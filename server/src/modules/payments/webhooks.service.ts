import { BadRequestException, Injectable, InternalServerErrorException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, type ClientSession, type Connection, type Model } from 'mongoose';
import type Stripe from 'stripe';
import type { Env } from '../../config/env.js';
import { M } from '../../database/models.js';
import type { WebhookEvent } from '../../database/models.js';
import { BillingService } from './billing.service.js';
import { ConnectService } from './connect.service.js';
import { PaymentsService } from './payments.service.js';
import { idOf, StripeGateway } from './stripe.provider.js';

/** What an event does: DB writes inside the transaction, then side effects (transfers) after commit. */
interface EventPlan {
  apply: (session: ClientSession) => Promise<unknown>;
  after?: () => Promise<void>;
}

/**
 * Stripe webhook processing. Every event is recorded once in `WebhookEvent` (unique on
 * provider + eventId): processed/ignored duplicates are acknowledged without work, failed
 * ones are retried. Handlers are idempotent because Stripe delivers at least once.
 */
@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.WebhookEvent) private readonly events: Model<WebhookEvent>,
    private readonly stripe: StripeGateway,
    private readonly payments: PaymentsService,
    private readonly billing: BillingService,
    private readonly connect: ConnectService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Verifies the signature against the raw body; 400 on any mismatch. */
  verify(rawBody: Buffer | undefined, signature: string | undefined): Stripe.Event {
    const stripe = this.stripe.mode === 'stripe' ? this.stripe.require() : null;
    const secret = this.config.get('STRIPE_WEBHOOK_SECRET', { infer: true });
    if (!stripe || !secret) throw new ServiceUnavailableException('Stripe webhooks are not configured');
    if (!rawBody || !signature) throw new BadRequestException('Missing Stripe signature');
    try {
      return stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw new BadRequestException('Invalid Stripe signature');
    }
  }

  async handle(event: Stripe.Event): Promise<{ received: true; duplicate?: true; ignored?: true }> {
    const recordId = await this.claim(event);
    if (!recordId) return { received: true, duplicate: true };

    let plan: EventPlan | null;
    try {
      plan = await this.plan(event);
      if (plan) {
        const { apply } = plan;
        await this.conn.transaction(async (session) => {
          await apply(session);
          await this.events.updateOne({ _id: recordId }, { status: 'processed', processedAt: new Date(), error: null }, { session });
        });
      } else {
        await this.events.updateOne({ _id: recordId }, { status: 'ignored', processedAt: new Date(), error: null });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`webhook ${event.type} ${event.id} failed: ${message}`);
      await this.events.updateOne({ _id: recordId }, { status: 'failed', error: message.slice(0, 500) });
      // A 5xx makes Stripe retry with backoff.
      throw new InternalServerErrorException('Webhook processing failed');
    }

    if (!plan) return { received: true, ignored: true };
    if (plan.after) {
      try {
        await plan.after();
      } catch (err) {
        // Post-commit work (transfers) records its own failures; never fail the acknowledged event.
        this.logger.error(`webhook ${event.type} ${event.id} post-commit step failed: ${(err as Error).message}`);
      }
    }
    return { received: true };
  }

  /**
   * Inserts the event, or re-claims a failed one. Returns the record id to process, or null
   * when it was already processed/ignored or another delivery is processing it right now.
   */
  private async claim(event: Stripe.Event) {
    try {
      const created = await this.events.create({ provider: 'stripe', eventId: event.id, type: event.type, status: 'processing' });
      return created._id;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
    // Retry a failed event, or one stuck in `processing` (crashed instance) for over 5 minutes.
    const retried = await this.events
      .findOneAndUpdate(
        {
          provider: 'stripe',
          eventId: event.id,
          $or: [{ status: 'failed' }, { status: 'processing', updatedAt: { $lt: new Date(Date.now() - 5 * 60_000) } }],
        },
        { $set: { status: 'processing' }, $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      )
      .lean();
    return retried?._id ?? null;
  }

  /** Maps an event to its work. Network reads happen here, before the transaction opens. */
  private async plan(event: Stripe.Event): Promise<EventPlan | null> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = event.data.object;
        if (s.mode === 'subscription') return this.subscriptionFromSession(s);
        if (s.mode !== 'payment' || s.payment_status !== 'paid') return null; // async methods settle later
        return this.settleSession(s);
      }
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired': {
        const s = event.data.object;
        const paymentId = this.paymentIdOf(s);
        if (s.mode !== 'payment' || !paymentId) return null;
        const status = event.type === 'checkout.session.expired' ? 'expired' : 'failed';
        return { apply: (session) => this.payments.settleExpired(paymentId, session, status) };
      }
      case 'charge.refunded': {
        const charge = event.data.object;
        const refunds = await this.stripe.require().refunds.list({ charge: charge.id, limit: 100 });
        return {
          apply: async (session) => {
            for (const r of refunds.data) await this.payments.syncStripeRefund(r, session);
          },
        };
      }
      case 'refund.created':
      case 'refund.updated':
      case 'refund.failed': {
        const r = event.data.object;
        return { apply: (session) => this.payments.syncStripeRefund(r, session) };
      }
      case 'payment_intent.amount_capturable_updated':
      case 'payment_intent.canceled':
      case 'payment_intent.succeeded': {
        const pi = event.data.object;
        if (pi.metadata?.kind !== 'deposit') return null; // checkout intents settle via checkout.session.*
        return { apply: (session) => this.payments.syncDepositIntent(pi, session) };
      }
      case 'account.updated': {
        const account = event.data.object;
        return { apply: (session) => this.connect.syncAccount(account, session) };
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        // Re-read so out-of-order deliveries always apply the latest state.
        const sub = event.type === 'customer.subscription.deleted' ? event.data.object : await this.stripe.require().subscriptions.retrieve(event.data.object.id);
        return { apply: (session) => this.billing.syncSubscription(sub, session) };
      }
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const subId = idOf(event.data.object.parent?.subscription_details?.subscription);
        if (!subId) return null;
        const sub = await this.stripe.require().subscriptions.retrieve(subId);
        return { apply: (session) => this.billing.syncSubscription(sub, session) };
      }
      default:
        return null;
    }
  }

  private async settleSession(s: Stripe.Checkout.Session): Promise<EventPlan | null> {
    const paymentId = this.paymentIdOf(s);
    if (!paymentId) return null;
    const intentId = idOf(s.payment_intent);
    // The charge id is needed as `source_transaction` for the Connect transfers.
    const intent = intentId ? await this.stripe.require().paymentIntents.retrieve(intentId) : null;
    return {
      apply: (session) => this.payments.settleSucceeded(paymentId, { paymentIntentId: intentId, chargeId: idOf(intent?.latest_charge) }, session),
      // Runs on every delivery of the event; createTransfers only touches transfers still `pending`.
      after: () => this.payments.createTransfers(paymentId),
    };
  }

  private async subscriptionFromSession(s: Stripe.Checkout.Session): Promise<EventPlan | null> {
    const subId = idOf(s.subscription);
    if (!subId) return null;
    const sub = await this.stripe.require().subscriptions.retrieve(subId);
    return { apply: (session) => this.billing.syncSubscription(sub, session) };
  }

  private paymentIdOf(s: Stripe.Checkout.Session): string | null {
    const id = s.metadata?.paymentId ?? s.client_reference_id;
    return id && isValidObjectId(id) ? id : null;
  }
}
