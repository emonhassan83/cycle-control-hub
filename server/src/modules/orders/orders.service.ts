import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { escapeRegex, paginate, type PaginationQueryDto } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Invoice, Order } from '../../database/models.js';
import { AuditService, NotificationsService } from '../core/core.module.js';
import { PaymentsService } from '../payments/payments.service.js';
import { StockService } from '../products/stock.service.js';
import { orderStockLines } from './checkout.service.js';
import type { InvoiceQueryDto, MyOrdersQueryDto, OrgOrdersQueryDto, RefundOrderDto, UpdateOrderStatusDto } from './orders.dto.js';

type Status = UpdateOrderStatusDto['status'];
type OrderDoc = Order & { _id: Types.ObjectId };

/** Where each status may be reached from. `cancelled` is handled separately (refund + restock). */
const FROM: Record<Exclude<Status, 'cancelled'>, string[]> = {
  processing: ['paid'],
  shipped: ['processing'],
  ready_for_pickup: ['processing'],
  delivered: ['shipped', 'ready_for_pickup'],
};
const CANCELLABLE = ['pending_payment', 'paid', 'processing'];
const REFUNDABLE = ['paid', 'processing', 'shipped', 'ready_for_pickup', 'delivered', 'partially_refunded'];

const STATUS_COPY: Record<string, string> = {
  processing: 'is being prepared',
  shipped: 'has shipped',
  ready_for_pickup: 'is ready for pickup',
  delivered: 'was delivered',
  cancelled: 'was cancelled',
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(M.Order) private readonly orders: Model<Order>,
    @InjectModel(M.Invoice) private readonly invoices: Model<Invoice>,
    private readonly stock: StockService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /* ------------------------------------------------------------ customer */

  listMine(userId: string, q: MyOrdersQueryDto) {
    const filter: Record<string, unknown> = { customerId: oid(userId) };
    if (q.status) filter.status = q.status;
    return paginate(this.orders, filter as never, q, {
      sortable: ['createdAt', 'total'],
      searchFields: ['number'],
      populate: { path: 'organizationId', select: 'name slug' },
    });
  }

  async getMine(userId: string, id: string) {
    return found(await this.orders.findOne({ _id: id, customerId: userId }).populate('organizationId', 'name slug').populate('branchId', 'name city address').lean(), 'Order');
  }

  listMyInvoices(userId: string, q: InvoiceQueryDto) {
    const filter: Record<string, unknown> = { customerId: oid(userId) };
    if (q.source) filter.source = q.source;
    return paginate(this.invoices, filter as never, q, { sortable: ['issuedAt', 'total'], defaultSort: { issuedAt: -1 }, searchFields: ['number'] });
  }

  async getMyInvoice(userId: string, id: string) {
    return found(await this.invoices.findOne({ _id: id, customerId: userId }).lean(), 'Invoice');
  }

  /* ----------------------------------------------------------------- org */

  listForOrg(t: TenantContext, q: OrgOrdersQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t) };
    if (q.status) filter.status = q.status;
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    if (q.from || q.to) filter.createdAt = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lte: new Date(q.to) } : {}) };
    // Order numbers are the only searchable text, so match them here instead of via `q` on paginate.
    const { q: search, ...rest } = q;
    if (search) filter.number = new RegExp(escapeRegex(search), 'i');
    return paginate(this.orders, filter as never, rest as PaginationQueryDto, {
      sortable: ['createdAt', 'total', 'number'],
      populate: [{ path: 'customerId', select: 'name email' }, { path: 'branchId', select: 'name city' }],
    });
  }

  async getForOrg(t: TenantContext, id: string) {
    return found(
      await this.orders.findOne({ _id: id, ...scope(t) }).populate('customerId', 'name email phone').populate('branchId', 'name city').lean(),
      'Order',
    );
  }

  async updateStatus(t: TenantContext, user: AuthUser, id: string, dto: UpdateOrderStatusDto) {
    const order = found(await this.orders.findOne({ _id: id, ...scope(t) }).lean<OrderDoc>(), 'Order');
    if (dto.status === 'cancelled') return this.cancel(t, user, order);

    if (!FROM[dto.status].includes(order.status)) throw new ConflictException(`Cannot move an order from ${order.status} to ${dto.status}`);
    if (dto.status === 'shipped' && order.fulfilment !== 'ship') throw new BadRequestException('Pickup orders are marked ready for pickup');
    if (dto.status === 'ready_for_pickup' && order.fulfilment !== 'pickup') throw new BadRequestException('Shipped orders are marked shipped');
    if (dto.status === 'shipped' && !dto.tracking) throw new BadRequestException('Tracking carrier and number are required to ship');

    const updated = await this.orders
      .findOneAndUpdate(
        { _id: id, ...scope(t), status: order.status },
        { $set: { status: dto.status, ...(dto.status === 'shipped' ? { tracking: dto.tracking } : {}) }, $push: { statusHistory: { status: dto.status, at: new Date(), by: user.id } } },
        { returnDocument: 'after' },
      )
      .lean<OrderDoc>();
    if (!updated) throw new ConflictException('The order was changed by someone else, reload and retry');
    await this.tell(updated, dto.status);
    return updated;
  }

  /** Cancels before shipping: refunds what is left, puts paid stock back, or releases the reservation. */
  private async cancel(t: TenantContext, user: AuthUser, order: OrderDoc) {
    if (!CANCELLABLE.includes(order.status)) throw new ConflictException(`An order that is ${order.status} cannot be cancelled`);
    const now = new Date();
    const claimed = await this.orders
      .findOneAndUpdate(
        { _id: order._id, ...scope(t), status: order.status },
        { $set: { status: 'cancelled', cancelledAt: now, stockReserved: false }, $push: { statusHistory: { status: 'cancelled', at: now, by: user.id } } },
      )
      .lean<OrderDoc>();
    if (!claimed) throw new ConflictException('The order was changed by someone else, reload and retry');

    const ref = { refType: 'order' as const, refId: String(order._id), actorId: user.id };
    try {
      if (order.status === 'pending_payment') {
        if (claimed.stockReserved) await this.stock.release(orderStockLines(order), ref);
      } else {
        const remaining = order.total - order.refundedTotal;
        if (remaining > 0 && order.paymentId) {
          await this.payments.refund({ paymentId: String(order.paymentId), amount: remaining, reason: 'Order cancelled', organizationId: t.organizationId, orderId: String(order._id), actor: user });
        }
        for (const line of orderStockLines(order)) await this.stock.restock(line, ref);
      }
    } catch (err) {
      // Nothing was refunded: reopen the order so it can be retried.
      await this.orders.updateOne({ _id: order._id, status: 'cancelled' }, { $set: { status: order.status, cancelledAt: null, stockReserved: claimed.stockReserved }, $pop: { statusHistory: 1 } });
      throw err;
    }
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'order.cancel', entity: 'Order', entityId: String(order._id), data: { number: order.number } });
    const result = await this.orders.findById(order._id).lean<OrderDoc>();
    await this.tell(result!, 'cancelled');
    return result;
  }

  async refund(t: TenantContext, user: AuthUser, id: string, dto: RefundOrderDto) {
    const order = found(await this.orders.findOne({ _id: id, ...scope(t) }).lean<OrderDoc>(), 'Order');
    if (!REFUNDABLE.includes(order.status) && order.status !== 'cancelled') throw new ConflictException(`An order that is ${order.status} cannot be refunded`);
    if (!order.paymentId) throw new ConflictException('This order has no payment to refund');
    if (dto.amount > order.total - order.refundedTotal) throw new BadRequestException('Refund exceeds the amount still refundable');

    await this.payments.refund({ paymentId: String(order.paymentId), amount: dto.amount, reason: dto.reason, organizationId: t.organizationId, orderId: String(order._id), actor: user });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'order.refund', entity: 'Order', entityId: id, data: { amount: dto.amount, reason: dto.reason } });
    return this.getForOrg(t, id);
  }

  private tell(order: OrderDoc, status: string) {
    return this.notifications.notify({
      userId: String(order.customerId),
      kind: 'order',
      title: `Order ${order.number} ${STATUS_COPY[status] ?? status}`,
      body: status === 'shipped' && order.tracking?.number ? `${order.tracking.carrier ?? 'Carrier'} tracking: ${order.tracking.number}` : '',
      link: `/account/orders/${String(order._id)}`,
      email: status !== 'processing',
    });
  }

  /* ------------------------------------------------------------- invoices */

  listInvoicesForOrg(t: TenantContext, q: InvoiceQueryDto) {
    const filter: Record<string, unknown> = { ...scope(t, { branchField: false }) };
    if (q.source) filter.source = q.source;
    return paginate(this.invoices, filter as never, q, { sortable: ['issuedAt', 'total'], defaultSort: { issuedAt: -1 }, searchFields: ['number'] });
  }
}

