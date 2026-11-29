import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Connection, type Model } from 'mongoose';
import type { AuthUser } from '../../common/access.js';
import type { Env } from '../../config/env.js';
import { ReferenceService } from '../../database/database.module.js';
import { M } from '../../database/models.js';
import type { Cart, Coupon, Invoice, Order, StockLevel, User } from '../../database/models.js';
import { CronRegistry, NotificationsService, PaymentHooks, type PaymentRecord } from '../core/core.module.js';
import { PaymentsService } from '../payments/payments.service.js';
import { StockService, type StockLine } from '../products/stock.service.js';
import { CartService } from './cart.service.js';
import { CouponsService } from './coupons.service.js';
import type { CheckoutDto } from './orders.dto.js';
import { checkoutLines, orderTotals } from './pricing.js';

const RESERVATION_MINUTES = 30;
/** The Stripe `expired` webhook normally frees stock first; the cron only sweeps what it missed. */
const SWEEP_GRACE_MINUTES = 5;

type OrderDoc = Order & { _id: Types.ObjectId };
type OrderItem = { kind: 'product'; productId: Types.ObjectId; listingId: null; sku: string; name: string; quantity: number; unitPrice: number; refundedQuantity: number };

export const orderStockLines = (o: Order): StockLine[] =>
  o.items
    .filter((i) => i.productId)
    .map((i) => ({ organizationId: String(o.organizationId), branchId: String(o.branchId), productId: String(i.productId), quantity: i.quantity }));

@Injectable()
export class CheckoutService implements OnModuleInit {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.Order) private readonly orders: Model<Order>,
    @InjectModel(M.Cart) private readonly carts: Model<Cart>,
    @InjectModel(M.Coupon) private readonly coupons: Model<Coupon>,
    @InjectModel(M.Invoice) private readonly invoices: Model<Invoice>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.StockLevel) private readonly levels: Model<StockLevel>,
    private readonly config: ConfigService<Env, true>,
    private readonly cart: CartService,
    private readonly couponSvc: CouponsService,
    private readonly stock: StockService,
    private readonly payments: PaymentsService,
    private readonly refs: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly hooks: PaymentHooks,
    private readonly cron: CronRegistry,
  ) {}

  onModuleInit() {
    this.hooks.register('order', {
      succeeded: (payment, session) => this.onPaid(payment, session),
      expired: (payment, session) => this.onExpired(payment, session),
      refunded: (payment, refund, session) => this.onRefunded(payment, refund, session),
    });
    this.cron.register('orders.expire-reservations', () => this.sweepExpired());
  }

  /* ------------------------------------------------------------ checkout */

  async checkout(user: AuthUser, dto: CheckoutDto) {
    const cart = await this.cart.get(user.id);
    if (!cart.lines.length) throw new BadRequestException('Your cart is empty');

    // One order per organization and branch: an order is fulfilled from a single location.
    const groups = new Map<string, { organizationId: string; branchId: string; items: OrderItem[] }>();
    for (const l of cart.lines) {
      const key = `${l.organizationId}:${l.branchId}`;
      const g = groups.get(key) ?? { organizationId: l.organizationId, branchId: l.branchId, items: [] as OrderItem[] };
      g.items.push({ kind: 'product', productId: new Types.ObjectId(l.productId), listingId: null, sku: l.sku, name: l.name, quantity: l.quantity, unitPrice: l.unitPrice, refundedQuantity: 0 });
      groups.set(key, g);
    }
    // A new checkout replaces the customer's earlier unpaid ones, so repeated clicks don't pile up stock holds.
    // If an old checkout is paid anyway, onPaid revives or flags it (see reviveLatePaid).
    const previous = await this.orders.find({ customerId: user.id, status: 'pending_payment' }).lean<OrderDoc[]>();
    if (previous.length) await this.cancelUnpaid(previous);

    const drafts = [...groups.values()].map((g) => ({ ...g, subtotal: g.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) }));

    let discounts = drafts.map(() => 0);
    let coupon: { _id: Types.ObjectId; code: string } | null = null;
    if (dto.couponCode) {
      const applied = await this.couponSvc.apply(dto.couponCode, drafts);
      discounts = applied.discounts;
      coupon = applied.coupon as unknown as { _id: Types.ObjectId; code: string };
    }

    const taxBps = this.config.get('TAX_RATE_BPS', { infer: true });
    const now = new Date();
    const reservationExpiresAt = new Date(now.getTime() + RESERVATION_MINUTES * 60_000);
    const priced = await Promise.all(
      drafts.map(async (d, i) => ({
        ...d,
        discount: discounts[i]!,
        ...orderTotals({ subtotal: d.subtotal, discount: discounts[i]!, taxBps, fulfilment: dto.fulfilment }),
        number: await this.refs.next('order'),
      })),
    );
    if (priced.reduce((s, o) => s + o.total, 0) <= 0) throw new BadRequestException('Order total must be greater than zero');

    // Orders and stock reservations commit together; a short line aborts everything (409).
    const created = await this.conn.transaction(async (session) => {
      const docs = await this.orders.create(
        priced.map((o) => ({
          number: o.number,
          organizationId: o.organizationId,
          branchId: o.branchId,
          customerId: user.id,
          status: 'pending_payment',
          fulfilment: dto.fulfilment,
          items: o.items,
          subtotal: o.subtotal,
          discount: o.discount,
          tax: o.tax,
          shipping: o.shipping,
          total: o.total,
          couponCode: coupon && o.discount > 0 ? coupon.code : null,
          couponId: coupon && o.discount > 0 ? coupon._id : null,
          shippingAddress: dto.fulfilment === 'ship' ? dto.shippingAddress : null,
          stockReserved: true,
          reservationExpiresAt,
          statusHistory: [{ status: 'pending_payment', at: now, by: user.id }],
        })),
        { session, ordered: true },
      );
      for (const o of docs) await this.stock.reserve(orderStockLines(o), { refType: 'order', refId: String(o._id), actorId: user.id }, session);
      return docs.map((d) => d.toObject() as OrderDoc);
    });

    const orderIds = created.map((o) => String(o._id)).sort();
    try {
      const payouts = new Map<string, number>();
      for (const o of created) payouts.set(String(o.organizationId), (payouts.get(String(o.organizationId)) ?? 0) + o.total);
      const checkout = await this.payments.createCheckout({
        purpose: 'order',
        customer: user,
        lines: created.flatMap((o) => checkoutLines(o)),
        payouts: [...payouts].map(([organizationId, gross]) => ({ organizationId, gross })),
        orderIds,
        successPath: '/checkout/success?payment={PAYMENT_ID}',
        cancelPath: '/cart',
        expiresInMinutes: RESERVATION_MINUTES,
        idempotencyKey: `orders:${orderIds.join(',')}`,
      });
      await this.orders.updateMany({ _id: { $in: orderIds } }, { paymentId: checkout.paymentId });
      return { orderIds, paymentId: checkout.paymentId, checkoutUrl: checkout.checkoutUrl };
    } catch (err) {
      await this.cancelUnpaid(created);
      throw err;
    }
  }

  /** Checkout could not start: free the stock and close the orders. */
  private async cancelUnpaid(created: OrderDoc[]) {
    for (const o of created) {
      try {
        await this.conn.transaction(async (session) => {
          const cancelled = await this.orders.findOneAndUpdate(
            { _id: o._id, status: 'pending_payment' },
            { status: 'cancelled', cancelledAt: new Date(), stockReserved: false, $push: { statusHistory: { status: 'cancelled', at: new Date() } } },
            { session },
          );
          if (cancelled?.stockReserved) await this.stock.release(orderStockLines(o), { refType: 'order', refId: String(o._id) }, session);
        });
      } catch (e) {
        this.logger.error(`could not release order ${o.number}`, e instanceof Error ? e.stack : String(e));
      }
    }
  }

  /* --------------------------------------------------------------- hooks */

  private async onPaid(payment: PaymentRecord, session: ClientSession) {
    const now = new Date();
    const paid: OrderDoc[] = [];
    const couponIds = new Set<string>();
    const user = await this.users.findById(payment.customerId).select('name email company defaultAddress').lean();

    for (const id of payment.orderIds ?? []) {
      // The status guard makes a webhook retry a no-op.
      const order = await this.orders
        .findOneAndUpdate(
          { _id: id, status: 'pending_payment' },
          { $set: { status: 'paid', paidAt: now, stockReserved: false, reservationExpiresAt: null }, $push: { statusHistory: { status: 'paid', at: now } } },
          { session, returnDocument: 'after' },
        )
        .lean<OrderDoc>();
      if (!order) {
        const revived = await this.reviveLatePaid(id as Types.ObjectId, payment, now, session);
        if (revived) {
          if (revived.couponId) couponIds.add(String(revived.couponId));
          await this.createInvoice(revived, user, String(payment._id), session);
          paid.push(revived);
        }
        continue;
      }
      await this.stock.commit(orderStockLines(order), { refType: 'order', refId: String(order._id) }, session);
      if (order.couponId) couponIds.add(String(order.couponId));
      await this.createInvoice(order, user, String(payment._id), session);
      paid.push(order);
    }
    if (!paid.length) return;

    // One redemption per checkout, even when the coupon spread over several orders.
    for (const cid of couponIds) await this.coupons.updateOne({ _id: cid }, { $inc: { redemptions: 1 } }, { session });
    const productIds = paid.flatMap((o) => o.items.map((i) => i.productId).filter(Boolean));
    await this.carts.updateOne({ userId: payment.customerId as never }, { $pull: { items: { productId: { $in: productIds } } } }, { session });

    for (const o of paid) {
      await this.notifications.notify({
        userId: String(o.customerId),
        kind: 'order',
        title: `Order ${o.number} confirmed`,
        body: 'Thanks for your purchase. We will keep you posted on shipping.',
        link: `/account/orders/${String(o._id)}`,
        email: true,
        dedupeKey: `order-paid:${String(o._id)}`,
      });
      await this.notifications.notifyOrganization(String(o.organizationId), ['owner', 'staff'], {
        kind: 'order',
        title: `New order ${o.number}`,
        body: `${o.items.length} item(s), $${(o.total / 100).toFixed(2)}`,
        link: `/business/orders/${String(o._id)}`,
        dedupeKey: `order-new:${String(o._id)}`,
      });
    }
  }

  /**
   * Payment arrived for an order that had already expired or been superseded (its stock hold was
   * released). Re-take the stock if it is still available; otherwise flag the order so the owners
   * refund it. Never throws for unavailable stock: a throw would abort the webhook and Stripe would
   * retry forever. Returns the revived order, or null.
   */
  private async reviveLatePaid(id: Types.ObjectId, payment: PaymentRecord, now: Date, session: ClientSession): Promise<OrderDoc | null> {
    const order = await this.orders.findOne({ _id: id, status: { $in: ['expired', 'cancelled'] }, paidAt: null }).session(session).lean<OrderDoc>();
    if (!order) return null; // already paid (webhook retry) or cancelled after payment
    const lines = orderStockLines(order);
    const levels = await this.levels
      .find({ branchId: order.branchId, productId: { $in: lines.map((l) => l.productId) } })
      .session(session)
      .lean();
    const available = (pid: string) => {
      const l = levels.find((x) => String(x.productId) === pid);
      return l ? l.onHand - l.reserved : 0;
    };
    if (lines.every((l) => available(l.productId) >= l.quantity)) {
      for (const l of lines) await this.stock.consume(l, { refType: 'order', refId: String(order._id) }, session);
      return this.orders
        .findOneAndUpdate(
          { _id: id },
          { $set: { status: 'paid', paidAt: now, stockReserved: false, reservationExpiresAt: null, cancelledAt: null }, $push: { statusHistory: { status: 'paid', at: now } } },
          { session, returnDocument: 'after' },
        )
        .lean<OrderDoc>();
    }
    await this.orders.updateOne(
      { _id: id },
      { $set: { paidAt: now }, $push: { statusHistory: { status: 'paid_after_expiry_refund_needed', at: now } } },
      { session },
    );
    await this.notifications.notifyOrganization(String(order.organizationId), ['owner'], {
      kind: 'order',
      title: `Refund needed for order ${order.number}`,
      body: 'Payment arrived after the order expired and the stock is no longer available. Refund it from the order page.',
      link: `/business/orders/${String(order._id)}`,
      dedupeKey: `order-refund-needed:${String(order._id)}:${String(payment._id)}`,
    });
    return null;
  }

  private async createInvoice(order: OrderDoc, user: Pick<User, 'name' | 'email' | 'company' | 'defaultAddress'> | null, paymentId: string, session: ClientSession) {
    const company = user?.company?.name ? user.company : null;
    const lines = order.items.map((i) => ({ description: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.quantity * i.unitPrice }));
    if (order.discount > 0) lines.push({ description: order.couponCode ? `Discount (${order.couponCode})` : 'Discount', quantity: 1, unitPrice: -order.discount, total: -order.discount });
    if (order.shipping > 0) lines.push({ description: 'Shipping', quantity: 1, unitPrice: order.shipping, total: order.shipping });
    await this.invoices.create(
      [
        {
          number: await this.refs.next('invoice'),
          organizationId: order.organizationId,
          customerId: order.customerId,
          paymentId,
          source: 'order',
          sourceId: String(order._id),
          billTo: company
            ? { name: user!.name, email: user!.email, company: company.name, taxId: company.taxId, address: company.billingAddress ?? null }
            : { name: user?.name, email: user?.email, address: user?.defaultAddress ?? order.shippingAddress ?? null },
          lines,
          subtotal: order.subtotal - order.discount + order.shipping,
          tax: order.tax,
          total: order.total,
          status: 'paid',
        },
      ],
      { session },
    );
  }

  private async onExpired(payment: PaymentRecord, session: ClientSession) {
    for (const id of payment.orderIds ?? []) await this.expireOrder(id as Types.ObjectId, session);
  }

  /** pending_payment → expired and the reservation is released; false when the order already moved on. */
  private async expireOrder(id: Types.ObjectId, session: ClientSession): Promise<boolean> {
    const order = await this.orders
      .findOneAndUpdate(
        { _id: id, status: 'pending_payment' },
        { $set: { status: 'expired', stockReserved: false }, $push: { statusHistory: { status: 'expired', at: new Date() } } },
        { session },
      )
      .lean<OrderDoc>();
    if (!order) return false;
    // `order` is the document before the update, so stockReserved tells whether a reservation is still held.
    if (order.stockReserved) await this.stock.release(orderStockLines(order), { refType: 'order', refId: String(order._id) }, session);
    return true;
  }

  private async onRefunded(payment: PaymentRecord, refund: { refundId: string; amount: number; orderId?: string }, session: ClientSession) {
    const orderId = refund.orderId ?? (payment.orderIds?.length === 1 ? String(payment.orderIds[0]) : undefined);
    if (!orderId) return;
    // refundIds makes a retried refund event a no-op.
    const order = await this.orders
      .findOneAndUpdate({ _id: orderId, refundIds: { $ne: refund.refundId } }, { $inc: { refundedTotal: refund.amount }, $push: { refundIds: refund.refundId } }, { session, returnDocument: 'after' })
      .lean<OrderDoc>();
    if (!order || order.status === 'cancelled') return; // a cancelled order stays cancelled
    const status = order.refundedTotal >= order.total ? 'refunded' : 'partially_refunded';
    await this.orders.updateOne({ _id: orderId }, { $set: { status }, $push: { statusHistory: { status, at: new Date() } } }, { session });
  }

  /* ---------------------------------------------------------------- cron */

  private async sweepExpired(): Promise<number> {
    const cutoff = new Date(Date.now() - SWEEP_GRACE_MINUTES * 60_000);
    const stale = await this.orders.find({ status: 'pending_payment', reservationExpiresAt: { $lt: cutoff } }).select('_id').limit(200).lean();
    let count = 0;
    for (const { _id } of stale) {
      if (await this.conn.transaction((session) => this.expireOrder(_id, session))) count += 1;
    }
    return count;
  }
}
