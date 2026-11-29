import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model, type PipelineStage } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { Paginated } from '../../common/http.js';
import { paginate, type PaginationQueryDto } from '../../common/pagination.js';
import { M } from '../../database/models.js';
import type { Booking, Order, Payment, Refund, WebhookEvent, WorkOrder } from '../../database/models.js';
import type { AdminPaymentQueryDto, AdminRefundQueryDto, MyPaymentQueryDto, OrgTransactionQueryDto, WebhookEventQueryDto } from './payments.dto.js';

type UnionPipeline = Extract<PipelineStage.UnionWith['$unionWith'], { pipeline: unknown }>['pipeline'];

const SETTLED = ['succeeded', 'partially_refunded', 'refunded'];
const HIDDEN_PAYMENT_FIELDS = '-idempotencyKey';

/** Read models over payments: customer history, admin ledgers, and an organization's payouts and transactions. */
@Injectable()
export class FinanceService {
  constructor(
    @InjectModel(M.Payment) private readonly payments: Model<Payment>,
    @InjectModel(M.Refund) private readonly refunds: Model<Refund>,
    @InjectModel(M.WebhookEvent) private readonly events: Model<WebhookEvent>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.Order) private readonly orders: Model<Order>,
    @InjectModel(M.WorkOrder) private readonly workOrders: Model<WorkOrder>,
  ) {}

  /* ------------------------------------------------------------ customer */

  myPayments(user: AuthUser, q: MyPaymentQueryDto) {
    const filter: Record<string, unknown> = { customerId: new Types.ObjectId(user.id) };
    if (q.status) filter.status = q.status;
    return paginate(this.payments, filter, q, {
      sortable: ['createdAt', 'amount'],
      select: `${HIDDEN_PAYMENT_FIELDS} -transfers -stripeChargeId`,
    });
  }

  /** One of the caller's own payments; someone else's id is a 404. */
  async myPayment(user: AuthUser, id: string) {
    const payment = await this.payments
      .findOne({ _id: id, customerId: new Types.ObjectId(user.id) })
      .select(`${HIDDEN_PAYMENT_FIELDS} -transfers -stripeChargeId`)
      .lean();
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  /* --------------------------------------------------------------- admin */

  adminPayments(q: AdminPaymentQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.purpose) filter.purpose = q.purpose;
    if (q.from || q.to) filter.createdAt = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lt: new Date(q.to) } : {}) };
    return paginate(this.payments, filter, q, {
      sortable: ['createdAt', 'amount', 'paidAt'],
      select: HIDDEN_PAYMENT_FIELDS,
      populate: { path: 'customerId', select: 'name email' },
    });
  }

  async adminPayment(id: string) {
    const payment = await this.payments
      .findById(id)
      .populate('customerId', 'name email')
      .populate('transfers.organizationId', 'name slug')
      .lean();
    if (!payment) throw new NotFoundException('Payment not found');
    const refunds = await this.refunds.find({ paymentId: id }).populate('requestedBy', 'name email').sort({ createdAt: -1 }).lean();
    return { ...payment, refunds };
  }

  adminRefunds(q: AdminRefundQueryDto) {
    const filter: Record<string, unknown> = q.status ? { status: q.status } : {};
    return paginate(this.refunds, filter, q, {
      sortable: ['createdAt', 'amount'],
      populate: [
        { path: 'requestedBy', select: 'name email' },
        { path: 'organizationId', select: 'name slug' },
      ],
    });
  }

  adminWebhookEvents(q: WebhookEventQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.type) filter.type = q.type;
    return paginate(this.events, filter, q, { sortable: ['createdAt', 'attempts'] });
  }

  /* ---------------------------------------------------------- organization */

  /** One row per payout share (gross, fee, net, transfer status) with what was refunded on it. */
  async orgPayouts(t: TenantContext, q: PaginationQueryDto) {
    const org = new Types.ObjectId(t.organizationId);
    const pipeline: PipelineStage[] = [
      ...this.orgShares(org, SETTLED),
      {
        $lookup: {
          from: this.refunds.collection.name,
          let: { pid: '$_id' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$paymentId', '$$pid'] }, { $eq: ['$organizationId', org] }, { $ne: ['$status', 'failed'] }] } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ],
          as: 'refunded',
        },
      },
      {
        $project: {
          _id: 0,
          id: { $concat: [{ $toString: '$_id' }, ':', t.organizationId] },
          paymentId: '$_id',
          purpose: 1,
          gross: '$transfers.gross',
          fee: '$transfers.fee',
          net: '$transfers.net',
          status: '$transfers.status',
          stripeTransferId: '$transfers.stripeTransferId',
          refunded: { $ifNull: [{ $first: '$refunded.total' }, 0] },
          paidAt: 1,
          createdAt: 1,
        },
      },
      { $sort: { createdAt: -1 } },
    ];
    return this.page(this.payments, pipeline, q);
  }

  /**
   * Unified ledger for the business finance page, shaped like the client's `Transaction`
   * (`type` rental | order | service | refund | payout; cents; refunds negative).
   */
  async orgTransactions(t: TenantContext, q: OrgTransactionQueryDto) {
    const org = new Types.ObjectId(t.organizationId);
    const orgIdStr = t.organizationId;
    const reference = this.referenceLookups(org);

    const sales: UnionPipeline = [
      ...this.orgShares(org, ['pending', 'failed', ...SETTLED]),
      ...reference,
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          organizationId: orgIdStr,
          type: { $cond: [{ $eq: ['$purpose', 'booking'] }, 'rental', { $cond: [{ $eq: ['$purpose', 'work_order'] }, 'service', 'order'] }] },
          reference: { $ifNull: ['$reference', { $toString: '$_id' }] },
          amount: '$transfers.gross',
          fee: '$transfers.fee',
          status: {
            $cond: [
              { $eq: ['$status', 'refunded'] },
              'refunded',
              { $cond: [{ $in: ['$status', ['succeeded', 'partially_refunded']] }, 'succeeded', { $cond: [{ $eq: ['$status', 'pending'] }, 'pending', 'failed'] }] },
            ],
          },
          createdAt: { $ifNull: ['$paidAt', '$createdAt'] },
        },
      },
    ];

    const payouts: UnionPipeline = [
      ...this.orgShares(org, SETTLED),
      { $match: { 'transfers.status': 'paid' } },
      {
        $project: {
          _id: 0,
          id: { $concat: ['payout:', { $toString: '$_id' }] },
          organizationId: orgIdStr,
          type: 'payout',
          reference: { $ifNull: ['$transfers.stripeTransferId', { $toString: '$_id' }] },
          amount: '$transfers.net',
          fee: { $literal: 0 },
          status: 'succeeded',
          createdAt: { $ifNull: ['$paidAt', '$createdAt'] },
        },
      },
    ];

    const refunds: UnionPipeline = [
      { $match: { organizationId: org, status: { $ne: 'failed' } } },
      { $lookup: { from: this.bookings.collection.name, localField: 'bookingId', foreignField: '_id', as: 'b', pipeline: [{ $project: { reference: 1 } }] } },
      { $lookup: { from: this.orders.collection.name, localField: 'orderId', foreignField: '_id', as: 'o', pipeline: [{ $project: { number: 1 } }] } },
      {
        $project: {
          _id: 0,
          id: { $concat: ['refund:', { $toString: '$_id' }] },
          organizationId: orgIdStr,
          type: 'refund',
          reference: { $ifNull: [{ $first: '$b.reference' }, { $ifNull: [{ $first: '$o.number' }, { $toString: '$paymentId' }] }] },
          amount: { $multiply: ['$amount', -1] },
          fee: { $literal: 0 },
          status: { $cond: [{ $eq: ['$status', 'succeeded'] }, 'refunded', 'pending'] },
          createdAt: 1,
        },
      },
    ];

    // Start from the sales rows (on payments) and union the other two sources.
    const pipeline: PipelineStage[] = [
      ...(sales as PipelineStage[]),
      { $unionWith: { coll: this.payments.collection.name, pipeline: payouts } },
      { $unionWith: { coll: this.refunds.collection.name, pipeline: refunds } },
      ...(q.type ? [{ $match: { type: q.type } }] : []),
      { $sort: { createdAt: -1, id: 1 } },
    ];
    return this.page(this.payments, pipeline, q);
  }

  /** Payments with a share for `org`, unwound to that share. */
  private orgShares(org: Types.ObjectId, statuses: string[]): PipelineStage.FacetPipelineStage[] {
    return [
      { $match: { 'transfers.organizationId': org, status: { $in: statuses } } },
      { $unwind: '$transfers' },
      { $match: { 'transfers.organizationId': org } },
    ];
  }

  /** Human reference for a payment share: booking reference, this org's order number, or work order number. */
  private referenceLookups(org: Types.ObjectId): PipelineStage.FacetPipelineStage[] {
    return [
      { $lookup: { from: this.bookings.collection.name, localField: 'bookingId', foreignField: '_id', as: 'b', pipeline: [{ $project: { reference: 1 } }] } },
      { $lookup: { from: this.workOrders.collection.name, localField: 'workOrderId', foreignField: '_id', as: 'w', pipeline: [{ $project: { number: 1 } }] } },
      {
        $lookup: {
          from: this.orders.collection.name,
          let: { ids: '$orderIds' },
          pipeline: [{ $match: { $expr: { $and: [{ $in: ['$_id', { $ifNull: ['$$ids', []] }] }, { $eq: ['$organizationId', org] }] } } }, { $project: { number: 1 } }],
          as: 'o',
        },
      },
      { $addFields: { reference: { $ifNull: [{ $first: '$b.reference' }, { $ifNull: [{ $first: '$w.number' }, { $first: '$o.number' }] }] } } },
    ];
  }

  private async page(model: Model<any>, pipeline: PipelineStage[], q: PaginationQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const [result] = await model.aggregate<{ data: Record<string, unknown>[]; total: { n: number }[] }>([
      ...pipeline,
      { $facet: { data: [{ $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } },
    ]);
    const total = result?.total[0]?.n ?? 0;
    return new Paginated(result?.data ?? [], { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
  }
}
