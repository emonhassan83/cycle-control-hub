import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Types, type ClientSession, type Connection, type Model } from 'mongoose';
import Stripe from 'stripe';
import type { AuthUser } from '../../common/access.js';
import type { Lean } from '../../common/pagination.js';
import type { Env } from '../../config/env.js';
import { M } from '../../database/models.js';
import type { Booking, Organization, Payment, Plan, Refund, User } from '../../database/models.js';
import { AuditService } from '../core/audit.service.js';
import { CronRegistry } from '../core/cron.js';
import { PaymentHooks, type PaymentHookHandlers, type PaymentPurpose, type PaymentRecord } from '../core/payment-hooks.js';
import { checkoutTotal, refundableRemainder, splitPayouts, transferReversal } from './payments.math.js';
import { idOf, isSimulatedId, StripeGateway } from './stripe.provider.js';

/* ============================================================================
 * PUBLIC CONTRACT — other modules depend on these signatures. Keep them stable.
 * All amounts are integer USD cents.
 * ========================================================================== */

export interface CheckoutLine {
  name: string;
  description?: string;
  /** Unit amount in cents. */
  unitAmount: number;
  quantity: number;
}

export interface CreateCheckoutInput {
  purpose: PaymentPurpose;
  customer: AuthUser;
  lines: CheckoutLine[];
  /**
   * Gross amount owed to each organization. Payments computes the platform fee
   * (organization commissionBps ?? PLATFORM_COMMISSION_BPS) and the net payout.
   * Sum of gross must equal the sum of lines.
   */
  payouts: { organizationId: string; gross: number }[];
  orderIds?: string[];
  bookingId?: string;
  workOrderId?: string;
  /** Client paths (APP_URL is prefixed), e.g. `/checkout/success`. `{PAYMENT_ID}` is substituted. */
  successPath: string;
  cancelPath: string;
  /** Minutes until the checkout expires and the `expired` hook runs (min 30, Stripe's floor). */
  expiresInMinutes?: number;
  /** Saves the card for an off-session deposit hold later (rentals). */
  saveCardForDeposit?: boolean;
  /** Unique per business attempt, e.g. `booking:<id>` or `orders:<sorted ids>`. */
  idempotencyKey: string;
}

export interface CheckoutResult {
  paymentId: string;
  /** Stripe-hosted Checkout URL; null when payments run in dev-simulation mode. */
  checkoutUrl: string | null;
  expiresAt: Date;
}

export interface RefundInput {
  paymentId: string;
  /** Cents; must not exceed the refundable remainder. */
  amount: number;
  reason?: string;
  organizationId?: string;
  orderId?: string;
  bookingId?: string;
  actor: AuthUser;
}

export interface DepositResult {
  status: 'held' | 'captured' | 'released' | 'failed';
  paymentIntentId: string | null;
  amountCaptured?: number;
}

type PaymentDoc = Lean<Payment>;

const PAID = ['succeeded', 'partially_refunded'] as const;
const MIN_EXPIRY_MINUTES = 30;
const MAX_EXPIRY_MINUTES = 24 * 60;

/**
 * Stripe integration (test mode). Settles domain records through PaymentHooks.
 *
 * Money flow (Q4, separate charges and transfers): the customer pays the platform through
 * Checkout; once the charge succeeds each organization receives a Connect transfer of
 * gross − commission. The commission rate is the organization's own `commissionBps`, else its
 * business plan's `commissionBps`, else PLATFORM_COMMISSION_BPS.
 */
@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.Payment) private readonly payments: Model<Payment>,
    @InjectModel(M.Refund) private readonly refunds: Model<Refund>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.Plan) private readonly plans: Model<Plan>,
    private readonly stripe: StripeGateway,
    private readonly hooks: PaymentHooks,
    private readonly audit: AuditService,
    private readonly cron: CronRegistry,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit() {
    this.cron.register('payments.expire-stale-checkouts', () => this.expireStaleCheckouts());
  }

  /* ------------------------------------------------------------ checkout */

  /** Creates a Payment + Stripe Checkout Session. Idempotent on `idempotencyKey`. */
  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult> {
    const stripe = this.stripe.maybe();
    if (!input.idempotencyKey) throw new BadRequestException('idempotencyKey is required');
    const totals = checkoutTotal(input.lines, input.payouts);
    if ('error' in totals) throw new BadRequestException(totals.error);
    this.clientPath(input.successPath);
    this.clientPath(input.cancelPath);

    const existing = await this.payments.findOne({ idempotencyKey: input.idempotencyKey }).lean();
    if (existing) return this.resume(existing, input, stripe);

    const bps = await this.commissionBps(input.payouts.map((p) => p.organizationId));
    const transfers = splitPayouts(input.payouts, (id) => bps.get(id)!).map((t) => ({ ...t, status: 'pending' }));
    const minutes = Math.min(MAX_EXPIRY_MINUTES, Math.max(MIN_EXPIRY_MINUTES, input.expiresInMinutes ?? MIN_EXPIRY_MINUTES));

    let payment: PaymentDoc;
    try {
      const created = await this.payments.create({
        customerId: input.customer.id,
        purpose: input.purpose,
        orderIds: input.orderIds ?? [],
        bookingId: input.bookingId ?? null,
        workOrderId: input.workOrderId ?? null,
        amount: totals.total,
        currency: 'usd',
        status: 'pending',
        transfers,
        idempotencyKey: input.idempotencyKey,
        expiresAt: new Date(Date.now() + minutes * 60_000),
      });
      payment = created.toObject() as PaymentDoc;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      // A concurrent call with the same key won the insert.
      const winner = await this.payments.findOne({ idempotencyKey: input.idempotencyKey }).lean();
      if (!winner) throw err;
      return this.resume(winner, input, stripe);
    }

    if (!stripe) return { paymentId: String(payment._id), checkoutUrl: null, expiresAt: payment.expiresAt! };
    return this.openSession(stripe, payment, input);
  }

  /** Same key again: hand back the open checkout, refuse anything else (callers use a new key per attempt). */
  private async resume(existing: PaymentDoc, input: CreateCheckoutInput, stripe: Stripe | null): Promise<CheckoutResult> {
    if (String(existing.customerId) !== input.customer.id) throw new ConflictException('Checkout key already used');
    if (existing.status === 'succeeded' || existing.status === 'partially_refunded' || existing.status === 'refunded') {
      throw new ConflictException('This checkout has already been paid');
    }
    const open = existing.status === 'pending' && existing.expiresAt && existing.expiresAt.getTime() > Date.now() + 60_000;
    if (!open) throw new ConflictException('This checkout has expired; start a new one');
    if (!stripe || existing.checkoutUrl) {
      return { paymentId: String(existing._id), checkoutUrl: existing.checkoutUrl ?? null, expiresAt: existing.expiresAt! };
    }
    // The first attempt stopped between creating the Payment and the session; the Stripe
    // idempotency key makes this return the same session if it was in fact created.
    return this.openSession(stripe, existing, input);
  }

  private async openSession(stripe: Stripe, payment: PaymentDoc, input: CreateCheckoutInput): Promise<CheckoutResult> {
    const paymentId = String(payment._id);
    const metadata = { paymentId, purpose: input.purpose };
    try {
      const customer = await this.ensureUserCustomer(input.customer.id);
      const session = await stripe.checkout.sessions.create(
        {
          mode: 'payment',
          customer,
          client_reference_id: paymentId,
          line_items: input.lines.map((l) => ({
            quantity: l.quantity,
            price_data: {
              currency: 'usd',
              unit_amount: l.unitAmount,
              product_data: { name: l.name.slice(0, 250), ...(l.description ? { description: l.description.slice(0, 500) } : {}) },
            },
          })),
          expires_at: Math.floor(payment.expiresAt!.getTime() / 1000),
          metadata,
          payment_intent_data: {
            transfer_group: paymentId,
            metadata,
            ...(input.saveCardForDeposit ? { setup_future_usage: 'off_session' as const } : {}),
          },
          success_url: this.appUrl(input.successPath, paymentId),
          cancel_url: this.appUrl(input.cancelPath, paymentId),
        },
        { idempotencyKey: `checkout:${paymentId}` },
      );
      const expiresAt = new Date(session.expires_at * 1000);
      await this.payments.updateOne({ _id: payment._id }, { stripeCheckoutSessionId: session.id, checkoutUrl: session.url, expiresAt });
      return { paymentId, checkoutUrl: session.url, expiresAt };
    } catch (err) {
      this.logger.error(`checkout session for payment ${paymentId} failed: ${(err as Error).message}`);
      // Release the caller's holds (stock, day locks) right away instead of waiting for expiry.
      await this.conn
        .transaction((session) => this.settleExpired(paymentId, session, 'failed'))
        .catch((e: unknown) => this.logger.error(`releasing failed checkout ${paymentId}`, (e as Error).stack));
      throw new BadGatewayException('Could not start the payment. Please try again.');
    }
  }

  /** Simulation mode only: settle a pending payment as Stripe would. Only the paying customer. */
  async simulate(paymentId: string, user: AuthUser, outcome: 'succeeded' | 'expired') {
    this.stripe.assertSimulation();
    const payment = await this.payments.findOne({ _id: paymentId, customerId: user.id, purpose: { $ne: 'subscription' } }).lean();
    if (!payment) throw new NotFoundException('Payment not found');
    if (outcome === 'succeeded') {
      await this.conn.transaction((session) => this.settleSucceeded(paymentId, { paymentIntentId: `sim_pi_${paymentId}`, chargeId: `sim_ch_${paymentId}` }, session));
      await this.createTransfers(paymentId);
    } else {
      await this.conn.transaction((session) => this.settleExpired(paymentId, session, 'expired'));
    }
    return this.payments.findById(paymentId).select('-idempotencyKey').lean();
  }

  /* --------------------------------------------------------- settlement */

  /**
   * pending → succeeded and the domain's `succeeded` hook, inside the caller's transaction.
   * Returns the payment when this call settled it, null when it was already settled (idempotent).
   */
  async settleSucceeded(
    paymentId: string,
    ids: { paymentIntentId?: string | null; chargeId?: string | null },
    session: ClientSession,
  ): Promise<PaymentDoc | null> {
    const payment = await this.payments
      .findOneAndUpdate(
        { _id: paymentId, status: 'pending' },
        { $set: { status: 'succeeded', paidAt: new Date(), stripePaymentIntentId: ids.paymentIntentId ?? null, stripeChargeId: ids.chargeId ?? null } },
        { returnDocument: 'after', session },
      )
      .lean();
    if (!payment) {
      const current = await this.payments.findById(paymentId).select('status').session(session).lean();
      if (current && (current.status === 'expired' || current.status === 'failed')) {
        // Stripe charged after we released the holds: needs a manual refund or re-fulfilment.
        this.logger.error(`payment ${paymentId} was charged after it ${current.status}; review and refund manually`);
        await this.audit.log({ action: 'payment.paid_after_expiry', entity: 'Payment', entityId: paymentId, data: { ...ids } });
      }
      return null;
    }
    if (payment.purpose !== 'subscription') await this.handlers(payment.purpose).succeeded(this.record(payment), session);
    return payment;
  }

  /** pending → expired/failed and the domain's `expired` hook (releases holds). Idempotent. */
  async settleExpired(paymentId: string, session: ClientSession, status: 'expired' | 'failed' = 'expired'): Promise<PaymentDoc | null> {
    const payment = await this.payments.findOneAndUpdate({ _id: paymentId, status: 'pending' }, { $set: { status } }, { returnDocument: 'after', session }).lean();
    if (!payment) return null;
    if (payment.purpose !== 'subscription') await this.handlers(payment.purpose).expired(this.record(payment), session);
    return payment;
  }

  /**
   * Pays each organization its net share after the charge settled (run after the settle
   * transaction commits). Organizations without an active Connect account are marked `skipped`:
   * the funds stay on the platform balance until a payout job or a manual transfer pays them.
   * A failed transfer is marked `failed` and logged; it never fails the webhook.
   */
  async createTransfers(paymentId: string): Promise<void> {
    if (this.stripe.mode === 'disabled') return;
    const payment = await this.payments.findById(paymentId).lean();
    if (!payment || !['succeeded', 'partially_refunded', 'refunded'].includes(payment.status)) return;
    const pending = payment.transfers.filter((t) => t.status === 'pending');
    if (!pending.length) return;

    const orgs = await this.orgs
      .find({ _id: { $in: pending.map((t) => t.organizationId) } })
      .select('stripeAccountId stripeConnectStatus')
      .lean();
    const byId = new Map(orgs.map((o) => [String(o._id), o]));
    const stripe = this.stripe.mode === 'stripe' ? this.stripe.require() : null;

    for (const t of pending) {
      const orgId = String(t.organizationId);
      const org = byId.get(orgId);
      const account = org?.stripeConnectStatus === 'active' ? org.stripeAccountId : null;
      const usable = !!account && (stripe ? !isSimulatedId(account) : isSimulatedId(account));
      if (!usable || !t.net || payment.status === 'refunded') {
        await this.setTransfer(paymentId, orgId, { status: 'skipped' });
        continue;
      }
      if (!stripe) {
        await this.setTransfer(paymentId, orgId, { status: 'paid', stripeTransferId: `sim_tr_${paymentId}_${orgId}` });
        continue;
      }
      try {
        const transfer = await stripe.transfers.create(
          {
            amount: t.net,
            currency: 'usd',
            destination: account,
            transfer_group: paymentId,
            ...(payment.stripeChargeId && !isSimulatedId(payment.stripeChargeId) ? { source_transaction: payment.stripeChargeId } : {}),
            metadata: { paymentId, organizationId: orgId },
          },
          { idempotencyKey: `transfer:${paymentId}:${orgId}` },
        );
        await this.setTransfer(paymentId, orgId, { status: 'paid', stripeTransferId: transfer.id });
      } catch (err) {
        this.logger.error(`transfer for payment ${paymentId} to org ${orgId} failed: ${(err as Error).message}`);
        await this.setTransfer(paymentId, orgId, { status: 'failed' });
      }
    }
  }

  private setTransfer(paymentId: string, orgId: string, fields: { status: string; stripeTransferId?: string }, fromStatus = 'pending') {
    const set: Record<string, unknown> = { 'transfers.$.status': fields.status };
    if (fields.stripeTransferId) set['transfers.$.stripeTransferId'] = fields.stripeTransferId;
    return this.payments.updateOne(
      { _id: paymentId, transfers: { $elemMatch: { organizationId: new Types.ObjectId(orgId), status: fromStatus } } },
      { $set: set },
    );
  }

  /* ------------------------------------------------------------- refunds */

  /** Refunds part or all of a succeeded payment (Stripe Refunds API). Runs the `refunded` hook. */
  async refund(input: RefundInput): Promise<{ refundId: string; status: string; amount: number }> {
    const stripe = this.stripe.maybe();
    if (!Number.isInteger(input.amount) || input.amount < 1) throw new BadRequestException('Refund amount must be a positive integer (cents)');
    if (!isValidObjectId(input.paymentId)) throw new NotFoundException('Payment not found');
    const payment = await this.payments.findById(input.paymentId).lean();
    if (!payment) throw new NotFoundException('Payment not found');
    if (!(PAID as readonly string[]).includes(payment.status)) throw new ConflictException('Only paid payments can be refunded');

    const orgId = input.organizationId ?? (payment.transfers.length === 1 ? String(payment.transfers[0]!.organizationId) : undefined);
    if (!orgId && payment.transfers.length > 1) throw new BadRequestException('organizationId is required for payments split across organizations');
    const transfer = orgId ? payment.transfers.find((t) => String(t.organizationId) === orgId) : undefined;
    // Another organization's payment looks like a missing one.
    if (orgId && !transfer) throw new NotFoundException('Payment not found');

    const orgRefunded = orgId ? await this.refundedForOrg(String(payment._id), orgId) : 0;
    const remainder = refundableRemainder({
      amount: payment.amount,
      refundedAmount: payment.refundedAmount ?? 0,
      org: transfer ? { gross: transfer.gross ?? 0, refunded: orgRefunded } : undefined,
    });
    if (input.amount > remainder) throw new BadRequestException(`At most ${remainder} cents can be refunded`);

    // Reserve the amount atomically so concurrent refunds can never exceed the payment.
    const reserved = await this.payments.updateOne(
      { _id: payment._id, status: { $in: PAID }, $expr: { $gte: [{ $subtract: ['$amount', '$refundedAmount'] }, input.amount] } },
      { $inc: { refundedAmount: input.amount } },
    );
    if (!reserved.modifiedCount) throw new ConflictException('The payment changed while refunding; please retry');

    const refund = await this.refunds.create({
      paymentId: payment._id,
      organizationId: orgId,
      orderId: input.orderId,
      bookingId: input.bookingId,
      amount: input.amount,
      reason: input.reason ?? '',
      status: 'pending',
      requestedBy: input.actor.id,
    });
    const refundId = String(refund._id);

    let stripeStatus = 'succeeded';
    let stripeRefundId = `sim_re_${refundId}`;
    if (stripe && !isSimulatedId(payment.stripePaymentIntentId)) {
      const intentId = payment.stripePaymentIntentId;
      try {
        if (!intentId) throw new Error('payment has no PaymentIntent');
        const r = await stripe.refunds.create(
          { payment_intent: intentId, amount: input.amount, reason: 'requested_by_customer', metadata: { refundId, paymentId: String(payment._id) } },
          { idempotencyKey: `refund:${refundId}` },
        );
        stripeStatus = r.status ?? 'pending';
        stripeRefundId = r.id;
      } catch (err) {
        this.logger.error(`stripe refund ${refundId} failed: ${(err as Error).message}`);
        await this.conn.transaction((session) => this.failRefund(refundId, session));
        throw new BadGatewayException('The refund could not be processed by the card network');
      }
    }
    await this.refunds.updateOne({ _id: refund._id }, { stripeRefundId });

    if (transfer && orgId) await this.reverseTransfer(stripe, payment, transfer, orgId, orgRefunded, input.amount, refundId);

    let status: 'succeeded' | 'pending' | 'failed' = 'pending';
    if (stripeStatus === 'succeeded') {
      await this.conn.transaction((session) => this.completeRefund(refundId, session));
      status = 'succeeded';
    } else if (stripeStatus === 'failed' || stripeStatus === 'canceled') {
      await this.conn.transaction((session) => this.failRefund(refundId, session));
      status = 'failed';
    }
    // Otherwise pending: refund.updated / charge.refunded finishes it.

    await this.audit.log({
      actor: input.actor,
      organizationId: orgId ?? null,
      action: 'payment.refund',
      entity: 'Payment',
      entityId: String(payment._id),
      data: { refundId, amount: input.amount, status, reason: input.reason ?? '' },
    });
    return { refundId, status, amount: input.amount };
  }

  /** Takes the organization's proportional share of a refund back from its paid transfer. */
  private async reverseTransfer(
    stripe: Stripe | null,
    payment: PaymentDoc,
    transfer: PaymentDoc['transfers'][number],
    orgId: string,
    refundedBefore: number,
    amount: number,
    refundId: string,
  ) {
    if (transfer.status !== 'paid' || !transfer.stripeTransferId) return;
    const reversal = transferReversal({ gross: transfer.gross ?? 0, net: transfer.net ?? 0, refundedBefore, refundAmount: amount });
    if (reversal > 0 && stripe && !isSimulatedId(transfer.stripeTransferId)) {
      try {
        await stripe.transfers.createReversal(
          transfer.stripeTransferId,
          { amount: reversal, metadata: { refundId, paymentId: String(payment._id) } },
          { idempotencyKey: `reversal:${refundId}` },
        );
      } catch (err) {
        // The customer is refunded either way; the platform recovers the share manually.
        this.logger.error(`transfer reversal for refund ${refundId} failed: ${(err as Error).message}`);
        await this.audit.log({ organizationId: orgId, action: 'payment.reversal_failed', entity: 'Refund', entityId: refundId, data: { reversal } });
        return;
      }
    }
    if (refundedBefore + amount >= (transfer.gross ?? 0)) await this.setTransfer(String(payment._id), orgId, { status: 'reversed' }, 'paid');
  }

  /** Refund pending → succeeded: payment status and the domain's `refunded` hook. Idempotent. */
  async completeRefund(refundId: string, session: ClientSession) {
    const refund = await this.refunds.findOneAndUpdate({ _id: refundId, status: 'pending' }, { $set: { status: 'succeeded' } }, { returnDocument: 'after', session }).lean();
    if (!refund) return;
    const payment = await this.payments.findById(refund.paymentId).session(session).lean();
    if (!payment) return;
    const status = payment.refundedAmount >= payment.amount ? 'refunded' : 'partially_refunded';
    await this.payments.updateOne({ _id: payment._id, status: { $in: [...PAID, 'refunded'] } }, { $set: { status } }, { session });
    if (payment.purpose === 'subscription') return;
    await this.hooks.get(payment.purpose)?.refunded?.(
      { ...this.record(payment), status },
      {
        refundId,
        amount: refund.amount,
        ...(refund.orderId ? { orderId: String(refund.orderId) } : {}),
        ...(refund.bookingId ? { bookingId: String(refund.bookingId) } : {}),
      },
      session,
    );
  }

  /** Refund pending → failed: give the reserved amount back to the payment. Idempotent. */
  async failRefund(refundId: string, session: ClientSession) {
    const refund = await this.refunds.findOneAndUpdate({ _id: refundId, status: 'pending' }, { $set: { status: 'failed' } }, { returnDocument: 'after', session }).lean();
    if (!refund) return;
    const payment = await this.payments
      .findOneAndUpdate({ _id: refund.paymentId }, { $inc: { refundedAmount: -refund.amount } }, { returnDocument: 'after', session })
      .lean();
    if (!payment || !['succeeded', 'partially_refunded', 'refunded'].includes(payment.status)) return;
    const status = payment.refundedAmount <= 0 ? 'succeeded' : payment.refundedAmount >= payment.amount ? 'refunded' : 'partially_refunded';
    await this.payments.updateOne({ _id: payment._id }, { $set: { status } }, { session });
  }

  /**
   * Webhook path for refunds: links a Stripe refund to its Refund record (creating one for
   * refunds issued from the Stripe dashboard) and completes or fails it.
   */
  async syncStripeRefund(r: Stripe.Refund, session: ClientSession): Promise<boolean> {
    let refund = await this.refunds.findOne({ stripeRefundId: r.id }).session(session).lean();
    const ownId = r.metadata?.refundId;
    if (!refund && ownId && isValidObjectId(ownId)) refund = await this.refunds.findById(ownId).session(session).lean();

    if (!refund) {
      const intentId = idOf(r.payment_intent);
      const payment = intentId ? await this.payments.findOne({ stripePaymentIntentId: intentId }).session(session).lean() : null;
      if (!payment || r.status === 'failed' || r.status === 'canceled') return false;
      const [created] = await this.refunds.create(
        [
          {
            paymentId: payment._id,
            organizationId: payment.transfers.length === 1 ? payment.transfers[0]!.organizationId : undefined,
            amount: r.amount,
            reason: 'Issued in Stripe',
            status: 'pending',
            stripeRefundId: r.id,
          },
        ],
        { session },
      );
      await this.payments.updateOne({ _id: payment._id }, { $inc: { refundedAmount: r.amount } }, { session });
      refund = created!.toObject();
    } else if (!refund.stripeRefundId) {
      await this.refunds.updateOne({ _id: refund._id }, { stripeRefundId: r.id }, { session });
    }

    if (r.status === 'succeeded') await this.completeRefund(String(refund._id), session);
    else if (r.status === 'failed' || r.status === 'canceled') await this.failRefund(String(refund._id), session);
    return true;
  }

  private async refundedForOrg(paymentId: string, orgId: string): Promise<number> {
    const [row] = await this.refunds.aggregate<{ total: number }>([
      { $match: { paymentId: new Types.ObjectId(paymentId), organizationId: new Types.ObjectId(orgId), status: { $ne: 'failed' } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return row?.total ?? 0;
  }

  /* ------------------------------------------------------------ deposits */

  /**
   * Places a manual-capture hold for the booking's deposit on the card saved at checkout.
   * Card holds expire after about 7 days (docs/plan.md §8): rentals longer than that need a
   * different deposit strategy (re-authorize or charge-and-refund).
   */
  async holdDeposit(bookingId: string): Promise<DepositResult> {
    const stripe = this.stripe.maybe();
    const booking = await this.booking(bookingId);
    if (!(booking.deposit > 0)) throw new BadRequestException('This booking has no deposit');
    if (booking.depositStatus === 'held' || booking.depositStatus === 'captured') {
      return { status: booking.depositStatus, paymentIntentId: booking.depositPaymentIntentId ?? null };
    }
    const holdable = { _id: booking._id, depositStatus: { $in: ['none', 'failed', 'released'] as const } };

    if (!stripe) {
      const id = `sim_pi_deposit_${bookingId}`;
      await this.bookings.updateOne(holdable, { depositStatus: 'held', depositPaymentIntentId: id });
      return { status: 'held', paymentIntentId: id };
    }

    const payment = booking.paymentId ? await this.payments.findById(booking.paymentId).lean() : null;
    if (!payment?.stripePaymentIntentId || !(PAID as readonly string[]).includes(payment.status)) {
      throw new ConflictException('The booking has not been paid yet');
    }
    const paid = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
    const paymentMethod = idOf(paid.payment_method);
    const customer = idOf(paid.customer);
    if (!paymentMethod || !customer) {
      await this.bookings.updateOne(holdable, { depositStatus: 'failed' });
      return { status: 'failed', paymentIntentId: null };
    }

    // A new key per attempt after a failure; the same key while one attempt is in flight.
    const attempt = booking.depositStatus === 'none' ? 'first' : String((booking as { updatedAt?: Date }).updatedAt?.getTime() ?? Date.now());
    try {
      const hold = await stripe.paymentIntents.create(
        {
          amount: booking.deposit,
          currency: 'usd',
          customer,
          payment_method: paymentMethod,
          capture_method: 'manual',
          confirm: true,
          off_session: true,
          description: `Security deposit ${booking.reference}`,
          metadata: { kind: 'deposit', bookingId },
        },
        { idempotencyKey: `deposit:${bookingId}:${attempt}` },
      );
      if (hold.status === 'requires_capture') {
        await this.bookings.updateOne(holdable, { depositStatus: 'held', depositPaymentIntentId: hold.id });
        return { status: 'held', paymentIntentId: hold.id };
      }
      // e.g. requires_action: an off-session hold cannot complete 3-D Secure.
      await stripe.paymentIntents.cancel(hold.id).catch(() => undefined);
      await this.bookings.updateOne(holdable, { depositStatus: 'failed', depositPaymentIntentId: hold.id });
      return { status: 'failed', paymentIntentId: hold.id };
    } catch (err) {
      if (!(err instanceof Stripe.errors.StripeCardError)) throw err;
      this.logger.warn(`deposit hold declined for booking ${bookingId}: ${err.code ?? 'card_error'}`);
      await this.bookings.updateOne(holdable, { depositStatus: 'failed' });
      return { status: 'failed', paymentIntentId: null };
    }
  }

  /** Captures up to the held amount (damage, overage). Remaining hold is released by Stripe. */
  async captureDeposit(bookingId: string, amount: number): Promise<DepositResult> {
    const stripe = this.stripe.maybe();
    if (!Number.isInteger(amount) || amount < 0) throw new BadRequestException('Capture amount must be a non-negative integer (cents)');
    if (amount === 0) return this.releaseDeposit(bookingId);
    const booking = await this.booking(bookingId);
    const intentId = booking.depositPaymentIntentId ?? null;
    if (booking.depositStatus === 'captured') return { status: 'captured', paymentIntentId: intentId };
    if (booking.depositStatus !== 'held' || !intentId) throw new ConflictException('There is no deposit hold to capture');
    if (amount > booking.deposit) throw new BadRequestException(`At most ${booking.deposit} cents can be captured`);

    let captured = amount;
    if (stripe && !isSimulatedId(intentId)) {
      try {
        const pi = await stripe.paymentIntents.capture(intentId, { amount_to_capture: amount }, { idempotencyKey: `deposit-capture:${intentId}` });
        captured = pi.amount_received;
      } catch (err) {
        if (err instanceof Stripe.errors.StripeInvalidRequestError) {
          // Usually the hold expired (≈7 days) or was cancelled in Stripe.
          await this.bookings.updateOne({ _id: booking._id, depositStatus: 'held' }, { depositStatus: 'released' });
          throw new ConflictException('The deposit hold is no longer available');
        }
        throw err;
      }
    }
    await this.bookings.updateOne({ _id: booking._id, depositStatus: 'held' }, { depositStatus: 'captured' });
    return { status: 'captured', paymentIntentId: intentId, amountCaptured: captured };
  }

  /** Cancels the deposit hold. */
  async releaseDeposit(bookingId: string): Promise<DepositResult> {
    const stripe = this.stripe.maybe();
    const booking = await this.booking(bookingId);
    const intentId = booking.depositPaymentIntentId ?? null;
    if (booking.depositStatus === 'captured') return { status: 'captured', paymentIntentId: intentId };
    if (booking.depositStatus !== 'held' || !intentId) return { status: booking.depositStatus === 'failed' ? 'failed' : 'released', paymentIntentId: intentId };

    if (stripe && !isSimulatedId(intentId)) {
      try {
        await stripe.paymentIntents.cancel(intentId, {}, { idempotencyKey: `deposit-release:${intentId}` });
      } catch (err) {
        // Already cancelled or expired in Stripe: the hold is gone, which is what we want.
        if (!(err instanceof Stripe.errors.StripeInvalidRequestError)) throw err;
      }
    }
    await this.bookings.updateOne({ _id: booking._id, depositStatus: 'held' }, { depositStatus: 'released' });
    return { status: 'released', paymentIntentId: intentId };
  }

  /** Webhook path: keeps Booking.depositStatus in step with the deposit PaymentIntent. */
  async syncDepositIntent(pi: Stripe.PaymentIntent, session: ClientSession): Promise<boolean> {
    const bookingId = pi.metadata?.kind === 'deposit' ? pi.metadata.bookingId : undefined;
    if (!bookingId || !isValidObjectId(bookingId)) return false;
    const filter = { _id: bookingId, depositPaymentIntentId: { $in: [pi.id, null] } };
    if (pi.status === 'requires_capture') {
      await this.bookings.updateOne({ ...filter, depositStatus: { $in: ['none', 'failed'] as const } }, { depositStatus: 'held', depositPaymentIntentId: pi.id }, { session });
    } else if (pi.status === 'succeeded') {
      await this.bookings.updateOne({ ...filter, depositStatus: { $ne: 'captured' } }, { depositStatus: 'captured', depositPaymentIntentId: pi.id }, { session });
    } else if (pi.status === 'canceled') {
      await this.bookings.updateOne({ ...filter, depositStatus: 'held' }, { depositStatus: 'released' }, { session });
    }
    return true;
  }

  private async booking(bookingId: string) {
    const booking = isValidObjectId(bookingId) ? await this.bookings.findById(bookingId).lean() : null;
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  /* ----------------------------------------------------------- customers */

  /** The user's Stripe customer id, created once and stored on the user. */
  async ensureUserCustomer(userId: string): Promise<string> {
    const stripe = this.stripe.require('Stripe customers');
    const user = await this.users.findById(userId).select('name email stripeCustomerId').lean();
    if (!user) throw new NotFoundException('User not found');
    if (user.stripeCustomerId) return user.stripeCustomerId;
    const customer = await stripe.customers.create({ email: user.email, name: user.name, metadata: { userId } }, { idempotencyKey: `customer:user:${userId}` });
    await this.users.updateOne({ _id: userId, stripeCustomerId: null }, { stripeCustomerId: customer.id });
    return customer.id;
  }

  /** The organization's Stripe customer id (SaaS billing), created once and stored on the organization. */
  async ensureOrgCustomer(organizationId: string): Promise<string> {
    const stripe = this.stripe.require('Stripe customers');
    const org = await this.orgs.findById(organizationId).select('name email stripeCustomerId').lean();
    if (!org) throw new NotFoundException('Organization not found');
    if (org.stripeCustomerId) return org.stripeCustomerId;
    const customer = await stripe.customers.create(
      { email: org.email, name: org.name, metadata: { organizationId } },
      { idempotencyKey: `customer:org:${organizationId}` },
    );
    await this.orgs.updateOne({ _id: organizationId, stripeCustomerId: null }, { stripeCustomerId: customer.id });
    return customer.id;
  }

  /* ------------------------------------------------------------- helpers */

  /** Effective commission per organization: org override → business plan → platform default. */
  async commissionBps(organizationIds: string[]): Promise<Map<string, number>> {
    const ids = [...new Set(organizationIds)];
    if (!ids.every((id) => isValidObjectId(id))) throw new BadRequestException('Invalid organization in payouts');
    const orgs = await this.orgs.find({ _id: { $in: ids } }).select('commissionBps planCode').lean();
    if (orgs.length !== ids.length) throw new BadRequestException('Unknown organization in payouts');
    const plans = await this.plans
      .find({ audience: 'business', code: { $in: orgs.map((o) => o.planCode).filter(Boolean) } })
      .select('code commissionBps')
      .lean();
    const planBps = new Map(plans.map((p) => [p.code, p.commissionBps]));
    const fallback = this.config.get('PLATFORM_COMMISSION_BPS', { infer: true });
    return new Map(orgs.map((o) => [String(o._id), o.commissionBps ?? planBps.get(o.planCode ?? '') ?? fallback]));
  }

  private handlers(purpose: PaymentPurpose): PaymentHookHandlers {
    const h = this.hooks.get(purpose);
    // Failing makes Stripe retry the webhook until the domain module registers its hooks.
    if (!h) throw new Error(`No payment hooks registered for "${purpose}"`);
    return h;
  }

  private record(p: PaymentDoc): PaymentRecord {
    return {
      _id: p._id,
      purpose: p.purpose as PaymentRecord['purpose'],
      customerId: p.customerId,
      orderIds: p.orderIds,
      bookingId: p.bookingId,
      workOrderId: p.workOrderId,
      amount: p.amount,
      status: p.status,
      stripePaymentIntentId: p.stripePaymentIntentId,
    };
  }

  private clientPath(path: string) {
    // Relative app paths only, so checkout can never redirect off-site.
    if (typeof path !== 'string' || !/^\/(?!\/)/.test(path)) throw new BadRequestException('Redirect paths must be app-relative (start with "/")');
  }

  /** APP_URL + path with `{PAYMENT_ID}` substituted (string concat keeps Stripe's own `{…}` templates intact). */
  appUrl(path: string, paymentId?: string) {
    const base = this.config.get('APP_URL', { infer: true }).replace(/\/+$/, '');
    return `${base}${paymentId ? path.split('{PAYMENT_ID}').join(paymentId) : path}`;
  }

  /**
   * Daily safety net for missed `checkout.session.expired` webhooks (and the only expiry path in
   * simulation mode): settles pending checkouts that are well past their expiry.
   */
  private async expireStaleCheckouts(): Promise<number> {
    if (this.stripe.mode === 'disabled') return 0;
    const cutoff = new Date(Date.now() - 15 * 60_000);
    const stale = await this.payments
      .find({ status: 'pending', purpose: { $ne: 'subscription' }, expiresAt: { $lt: cutoff } })
      .select('stripeCheckoutSessionId')
      .limit(200)
      .lean();
    const stripe = this.stripe.mode === 'stripe' ? this.stripe.require() : null;
    let settled = 0;
    for (const p of stale) {
      const id = String(p._id);
      try {
        if (stripe && p.stripeCheckoutSessionId) {
          const s = await stripe.checkout.sessions.retrieve(p.stripeCheckoutSessionId, { expand: ['payment_intent'] });
          if (s.status === 'complete' && s.payment_status === 'paid') {
            const pi = typeof s.payment_intent === 'object' ? s.payment_intent : null;
            const done = await this.conn.transaction((session) =>
              this.settleSucceeded(id, { paymentIntentId: idOf(s.payment_intent), chargeId: idOf(pi?.latest_charge) }, session),
            );
            if (done) await this.createTransfers(id);
            settled++;
            continue;
          }
          if (s.status !== 'expired') continue;
        }
        if (await this.conn.transaction((session) => this.settleExpired(id, session))) settled++;
      } catch (err) {
        this.logger.error(`expiring stale checkout ${id} failed: ${(err as Error).message}`);
      }
    }
    return settled;
  }
}
