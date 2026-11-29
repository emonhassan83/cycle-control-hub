import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Connection, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { paginate, type Lean, type PaginationQueryDto } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { ReferenceService } from '../../database/database.module.js';
import { M } from '../../database/models.js';
import type {
  Branch,
  GarageVehicle,
  InventoryUnit,
  Invoice,
  Membership,
  Organization,
  Payment,
  Product,
  ServiceOffering,
  User,
  WorkOrder,
} from '../../database/models.js';
import { AuditService, CronRegistry, NotificationsService, PaymentHooks } from '../core/core.module.js';
import { PaymentsService, type CheckoutLine } from '../payments/payments.service.js';
import { StockService } from '../products/stock.service.js';
import type {
  AddPartDto,
  AddPhotoDto,
  CreateServiceBookingDto,
  CreateServiceOfferingDto,
  CreateWorkOrderDto,
  ScheduleWorkOrderDto,
  ServiceHistoryQueryDto,
  SetChecklistDto,
  UpdateServiceOfferingDto,
  WorkOrderQueryDto,
} from './maintenance.dto.js';

type Status = WorkOrder['status'];
type Job = Lean<WorkOrder>;

/** Used when the assigned mechanic has no hourly rate on their membership: USD 75/h. */
export const DEFAULT_LABOR_RATE_CENTS = 7500;
const MAX_PHOTOS = 30;

/** Internal notes and part costs stay inside the business. */
const CUSTOMER_SELECT = '-notes -partsUsed.unitCost -mechanicId';

/** Allowed status moves; anything else is a 409. */
const TRANSITIONS: Record<Status, Status[]> = {
  requested: ['scheduled', 'cancelled'],
  scheduled: ['inspecting', 'cancelled'],
  inspecting: ['awaiting_parts', 'in_progress'],
  awaiting_parts: ['in_progress'],
  in_progress: ['awaiting_parts', 'quality_check'],
  quality_check: ['in_progress', 'ready'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
};
const CLOSED: Status[] = ['completed', 'cancelled'];
/** Only managers schedule or cancel; mechanics move jobs through the shop floor. */
const MANAGER_ONLY: Status[] = ['scheduled', 'cancelled'];

/**
 * Billable lines for a job. Parts are always billed. Labour is billed by recorded hours at the job's
 * rate; while no hours are recorded the booked services' `priceFrom` stand in, so a job is never free by omission.
 */
export function buildLines(job: Pick<Job, 'partsUsed' | 'laborHours' | 'laborRate'>, offerings: Pick<ServiceOffering, 'name' | 'priceFrom'>[]): CheckoutLine[] {
  const lines: CheckoutLine[] = (job.partsUsed ?? []).map((p) => ({ name: p.name ?? 'Part', unitAmount: p.unitPrice ?? 0, quantity: p.quantity ?? 1 }));
  if ((job.laborHours ?? 0) > 0) {
    const rate = job.laborRate || DEFAULT_LABOR_RATE_CENTS;
    lines.push({ name: 'Labour', description: `${job.laborHours} h`, unitAmount: Math.round(job.laborHours * rate), quantity: 1 });
  } else {
    for (const o of offerings) lines.push({ name: o.name, unitAmount: o.priceFrom, quantity: 1 });
  }
  return lines.filter((l) => l.unitAmount > 0);
}
const sum = (lines: CheckoutLine[]) => lines.reduce((s, l) => s + l.unitAmount * l.quantity, 0);

@Injectable()
export class MaintenanceService implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.ServiceOffering) private readonly offerings: Model<ServiceOffering>,
    @InjectModel(M.WorkOrder) private readonly orders: Model<WorkOrder>,
    @InjectModel(M.GarageVehicle) private readonly garage: Model<GarageVehicle>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.Membership) private readonly memberships: Model<Membership>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Payment) private readonly payments: Model<Payment>,
    @InjectModel(M.Invoice) private readonly invoices: Model<Invoice>,
    private readonly refs: ReferenceService,
    private readonly stock: StockService,
    private readonly pay: PaymentsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly hooks: PaymentHooks,
    private readonly cron: CronRegistry,
  ) {}

  onModuleInit() {
    this.hooks.register('work_order', {
      succeeded: (p, s) => this.onPaid(p, s),
      expired: async (p, s) => {
        if (!p.workOrderId) return;
        await this.orders.updateOne({ _id: p.workOrderId, paymentStatus: 'pending' }, { paymentStatus: 'unpaid' }, { session: s });
      },
      refunded: (p, r, s) => this.onRefunded(p, r.amount, s),
    });
    this.cron.register('maintenance.service-due', () => this.notifyServiceDue());
  }

  /* ------------------------------------------------------ service catalog */

  listOfferings(t: TenantContext) {
    return this.offerings.find({ organizationId: t.organizationId }).sort({ name: 1 }).lean();
  }

  async createOffering(t: TenantContext, user: AuthUser, dto: CreateServiceOfferingDto) {
    const o = await this.offerings.create({ ...dto, organizationId: t.organizationId });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'service-offering.create', entity: 'ServiceOffering', entityId: String(o._id) });
    return o.toObject();
  }

  async updateOffering(t: TenantContext, user: AuthUser, id: string, dto: UpdateServiceOfferingDto) {
    const o = found(
      await this.offerings.findOneAndUpdate({ _id: id, organizationId: t.organizationId }, dto, { returnDocument: 'after', runValidators: true }).lean(),
      'Service',
    );
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'service-offering.update', entity: 'ServiceOffering', entityId: id, data: { fields: Object.keys(dto) } });
    return o;
  }

  async deleteOffering(t: TenantContext, user: AuthUser, id: string) {
    found(await this.offerings.findOneAndDelete({ _id: id, organizationId: t.organizationId }).lean(), 'Service');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'service-offering.delete', entity: 'ServiceOffering', entityId: id });
    return { deleted: true };
  }

  /** Active offerings of approved businesses, optionally narrowed to one branch's business. */
  async publicServices(branchSlug?: string) {
    let orgs = await this.orgs.find({ status: 'approved' }).select('name slug').lean();
    let branchFilter: Record<string, unknown> = { active: true };
    if (branchSlug) {
      const branch = found(await this.branches.findOne({ slug: branchSlug, active: true }).lean(), 'Branch');
      orgs = orgs.filter((o) => String(o._id) === String(branch.organizationId));
      found(orgs[0], 'Branch');
      branchFilter = { _id: branch._id };
    }
    const orgIds = orgs.map((o) => o._id);
    const [offerings, branches] = await Promise.all([
      this.offerings.find({ organizationId: { $in: orgIds }, active: true }).sort({ priceFrom: 1 }).lean(),
      this.branches.find({ organizationId: { $in: orgIds }, ...branchFilter }).select('organizationId name slug city state').lean(),
    ]);
    const orgById = new Map(orgs.map((o) => [String(o._id), o]));
    return offerings.map((o) => ({
      ...o,
      organization: orgById.get(String(o.organizationId)),
      branches: branches.filter((b) => String(b.organizationId) === String(o.organizationId)),
    }));
  }

  /* ----------------------------------------------------- customer bookings */

  async book(user: AuthUser, dto: CreateServiceBookingDto) {
    const branch = found(await this.branches.findOne({ _id: dto.branchId, active: true }).lean(), 'Branch');
    found(await this.orgs.exists({ _id: branch.organizationId, status: 'approved' }), 'Branch');
    const services = await this.offerings.find({ _id: { $in: dto.serviceIds }, organizationId: branch.organizationId, active: true }).lean();
    if (services.length !== new Set(dto.serviceIds).size) throw new BadRequestException('One or more services are not available at this branch');

    let vehicle = dto.vehicle;
    let mileage = dto.mileage ?? 0;
    if (dto.garageVehicleId) {
      const gv = found(await this.garage.findOne({ _id: dto.garageVehicleId, customerId: user.id }).lean(), 'Vehicle');
      vehicle = `${gv.year} ${gv.make} ${gv.model}`;
      mileage = dto.mileage ?? gv.mileage;
    }
    if (!vehicle) throw new BadRequestException('Choose a garage vehicle or describe the vehicle');

    const order = await this.orders.create({
      number: await this.refs.next('workOrder'),
      organizationId: branch.organizationId,
      branchId: branch._id,
      customerId: user.id,
      garageVehicleId: dto.garageVehicleId ?? null,
      vehicle,
      mileage,
      serviceIds: services.map((s) => s._id),
      complaint: dto.complaint,
      status: 'requested',
      scheduledFor: dto.preferredDate,
      estimate: services.reduce((s, o) => s + o.priceFrom, 0),
      statusHistory: [{ status: 'requested', at: new Date(), by: user.id }],
    });
    await this.notifications.notifyOrganization(String(branch.organizationId), ['owner', 'staff'], {
      kind: 'service',
      title: `New service request ${order.number}`,
      body: `${user.name} · ${vehicle}`,
      link: '/business/maintenance',
    });
    return order.toObject();
  }

  listMine(user: AuthUser, q: PaginationQueryDto) {
    return paginate(this.orders, { customerId: oid(user.id) }, q, {
      sortable: ['createdAt', 'scheduledFor', 'status'],
      searchFields: ['number', 'vehicle'],
      select: CUSTOMER_SELECT,
      populate: [
        { path: 'branchId', select: 'name slug city state phone' },
        { path: 'serviceIds', select: 'name priceFrom' },
      ],
    });
  }

  async getMine(user: AuthUser, id: string) {
    return found(
      await this.orders
        .findOne({ _id: id, customerId: user.id })
        .select(CUSTOMER_SELECT)
        .populate('branchId', 'name slug city state phone')
        .populate('serviceIds', 'name priceFrom')
        .lean(),
      'Service booking',
    );
  }

  async cancelMine(user: AuthUser, id: string) {
    const job = found(await this.orders.findOne({ _id: id, customerId: user.id }).lean(), 'Service booking');
    if (!['requested', 'scheduled'].includes(job.status)) throw new ConflictException('Only requested or scheduled bookings can be cancelled');
    const updated = await this.transition(job, 'cancelled', user.id);
    await this.notifications.notifyOrganization(String(job.organizationId), ['owner', 'staff'], {
      kind: 'service',
      title: `Service request ${job.number} cancelled`,
      body: `${user.name} cancelled the booking`,
      link: '/business/maintenance',
    });
    return updated;
  }

  /** Starts Stripe checkout for a finished job. The pending flag is claimed atomically so a double click can't open two checkouts. */
  async payMine(user: AuthUser, id: string) {
    const job = found(await this.orders.findOne({ _id: id, customerId: user.id }).lean(), 'Service booking');
    if (!['ready', 'completed'].includes(job.status)) throw new ConflictException('This job is not ready for payment yet');
    if (job.paymentStatus !== 'unpaid') throw new ConflictException(`Payment is ${job.paymentStatus}`);

    const lines = buildLines(job, await this.offerings.find({ _id: { $in: job.serviceIds } }).lean());
    const total = sum(lines);
    if (total <= 0) throw new BadRequestException('Nothing to pay for on this job');

    const claimed = await this.orders.findOneAndUpdate({ _id: id, customerId: user.id, paymentStatus: 'unpaid' }, { paymentStatus: 'pending', total }).lean();
    if (!claimed) throw new ConflictException('Payment is already in progress');
    try {
      // A new key per attempt: an expired checkout must not be replayed by idempotency.
      const attempt = (await this.payments.countDocuments({ workOrderId: job._id })) + 1;
      const result = await this.pay.createCheckout({
        purpose: 'work_order',
        customer: user,
        lines,
        payouts: [{ organizationId: String(job.organizationId), gross: total }],
        workOrderId: id,
        successPath: '/account/service?payment={PAYMENT_ID}',
        cancelPath: '/account/service',
        idempotencyKey: `work_order:${id}:${attempt}`,
      });
      return { paymentId: result.paymentId, checkoutUrl: result.checkoutUrl, expiresAt: result.expiresAt };
    } catch (err) {
      await this.orders.updateOne({ _id: id, paymentStatus: 'pending' }, { paymentStatus: 'unpaid' });
      throw err;
    }
  }

  async garageHistory(user: AuthUser, garageVehicleId: string) {
    found(await this.garage.exists({ _id: garageVehicleId, customerId: user.id }), 'Vehicle');
    return this.orders
      .find({ garageVehicleId, customerId: user.id, status: 'completed' })
      .select(CUSTOMER_SELECT)
      .populate('serviceIds', 'name')
      .sort({ completedAt: -1 })
      .lean();
  }

  /* --------------------------------------------------------- org work orders */

  /** Tenant scope plus the mechanic restriction: mechanics only ever see their own jobs. */
  private woScope(t: TenantContext) {
    return { ...scope(t), ...(t.membershipRole === 'mechanic' ? { mechanicId: oid(t.userId) } : {}) };
  }

  private async load(t: TenantContext, id: string): Promise<Job> {
    return found(await this.orders.findOne({ _id: id, ...this.woScope(t) }).lean(), 'Work order');
  }

  /** Jobs that can still be worked on; `billing` also requires that no payment has locked the bill. */
  private async loadWorkable(t: TenantContext, id: string, opts: { billing?: boolean } = {}): Promise<Job> {
    const job = await this.load(t, id);
    if (CLOSED.includes(job.status)) throw new ConflictException(`Work order is ${job.status}`);
    if (opts.billing && ['pending', 'paid'].includes(job.paymentStatus)) throw new ConflictException('This job is already being paid; parts and labour are locked');
    return job;
  }

  list(t: TenantContext, q: WorkOrderQueryDto) {
    const filter: Record<string, unknown> = this.woScope(t);
    if (q.status) filter.status = q.status;
    if (q.priority) filter.priority = q.priority;
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = oid(q.branchId);
    }
    if (q.mechanicId && t.membershipRole !== 'mechanic') filter.mechanicId = oid(q.mechanicId);
    if (q.from || q.to) filter.scheduledFor = { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) };
    return paginate(this.orders, filter, q, {
      sortable: ['createdAt', 'scheduledFor', 'status', 'priority', 'number'],
      searchFields: ['number', 'vehicle'],
      populate: [
        { path: 'customerId', select: 'name phone' },
        { path: 'mechanicId', select: 'name' },
        { path: 'branchId', select: 'name' },
      ],
    });
  }

  async get(t: TenantContext, id: string) {
    return found(
      await this.orders
        .findOne({ _id: id, ...this.woScope(t) })
        .populate('customerId', 'name phone email')
        .populate('mechanicId', 'name')
        .populate('branchId', 'name')
        .populate('serviceIds', 'name priceFrom')
        .lean(),
      'Work order',
    );
  }

  async create(t: TenantContext, user: AuthUser, dto: CreateWorkOrderDto) {
    assertBranchInScope(t, dto.branchId);
    if (!dto.unitId === !dto.customerId) throw new BadRequestException('Provide either unitId (fleet job) or customerId (customer job)');
    const services = dto.serviceIds?.length ? await this.offerings.find({ _id: { $in: dto.serviceIds }, organizationId: t.organizationId }).lean() : [];
    if (services.length !== new Set(dto.serviceIds ?? []).size) throw new BadRequestException('One or more services do not belong to this business');
    if (dto.mechanicId) await this.assertMechanic(t.organizationId, dto.mechanicId, dto.branchId);

    let vehicle = dto.vehicle;
    let mileage = dto.mileage ?? 0;
    let garageVehicleId: string | null = null;
    if (dto.unitId) {
      const unit = found(
        await this.units.findOne({ _id: dto.unitId, ...scope(t) }).populate<{ modelId: { make: string; model: string; year: number } | null }>('modelId', 'make model year').lean(),
        'Unit',
      );
      if (String(unit.branchId) !== dto.branchId) throw new BadRequestException('The unit belongs to a different branch');
      vehicle = unit.modelId ? `${unit.modelId.year} ${unit.modelId.make} ${unit.modelId.model}` : unit.vin;
      mileage = dto.mileage ?? unit.mileage;
    } else {
      found(await this.users.exists({ _id: dto.customerId, status: 'active', role: 'customer' }), 'Customer');
      if (dto.garageVehicleId) {
        const gv = found(await this.garage.findOne({ _id: dto.garageVehicleId, customerId: dto.customerId }).lean(), 'Vehicle');
        garageVehicleId = dto.garageVehicleId;
        vehicle = `${gv.year} ${gv.make} ${gv.model}`;
        mileage = dto.mileage ?? gv.mileage;
      }
      if (!vehicle) throw new BadRequestException('vehicle is required for customer jobs');
    }

    const status: Status = dto.scheduledFor ? 'scheduled' : 'requested';
    const number = await this.refs.next('workOrder');
    const order = await this.conn.transaction(async (session) => {
      if (dto.unitId) {
        // Only an idle unit can go into the shop; this also stops two jobs claiming the same unit.
        const r = await this.units.updateOne({ _id: dto.unitId, organizationId: t.organizationId, status: 'available' }, { status: 'maintenance' }, { session });
        if (r.matchedCount === 0) throw new ConflictException('The unit is not available for maintenance');
      }
      const [created] = await this.orders.create(
        [
          {
            number,
            organizationId: t.organizationId,
            branchId: dto.branchId,
            customerId: dto.customerId ?? null,
            garageVehicleId,
            unitId: dto.unitId ?? null,
            vehicle,
            mileage,
            serviceIds: services.map((s) => s._id),
            complaint: dto.complaint ?? '',
            status,
            priority: (dto.priority ?? 'normal') as WorkOrder['priority'],
            mechanicId: dto.mechanicId ?? null,
            scheduledFor: dto.scheduledFor ?? null,
            estimate: services.reduce((s, o) => s + o.priceFrom, 0),
            paymentStatus: dto.unitId ? ('not_billable' as const) : ('unpaid' as const),
            statusHistory: [{ status, at: new Date(), by: user.id }],
          },
        ],
        { session },
      );
      return created!;
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'work-order.create', entity: 'WorkOrder', entityId: String(order._id), data: { number, fleet: !!dto.unitId } });
    return order.toObject();
  }

  async schedule(t: TenantContext, user: AuthUser, id: string, dto: ScheduleWorkOrderDto) {
    const job = await this.loadWorkable(t, id);
    if (dto.mechanicId) await this.assertMechanic(t.organizationId, dto.mechanicId, String(job.branchId));
    const update = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const updated = found(await this.orders.findOneAndUpdate({ _id: id, ...scope(t) }, update, { returnDocument: 'after' }).lean(), 'Work order');
    if (dto.mechanicId) {
      await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'work-order.assign', entity: 'WorkOrder', entityId: id, data: { mechanicId: dto.mechanicId } });
    }
    return updated;
  }

  async setStatus(t: TenantContext, user: AuthUser, id: string, to: Status) {
    const job = await this.load(t, id);
    if (!TRANSITIONS[job.status].includes(to)) throw new ConflictException(`Cannot move a ${job.status} job to ${to}`);
    if (t.membershipRole === 'mechanic' && MANAGER_ONLY.includes(to)) throw new ForbiddenException('Only a manager can schedule or cancel jobs');
    const updated = await this.transition(job, to, user.id);
    if (to === 'cancelled') {
      await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'work-order.cancel', entity: 'WorkOrder', entityId: id });
    }
    return updated;
  }

  async addNote(t: TenantContext, user: AuthUser, id: string, text: string) {
    await this.loadWorkable(t, id);
    return found(
      await this.orders
        .findOneAndUpdate({ _id: id, ...this.woScope(t) }, { $push: { notes: { authorId: user.id, author: user.name, at: new Date(), text } } }, { returnDocument: 'after' })
        .lean(),
      'Work order',
    );
  }

  async setChecklist(t: TenantContext, id: string, dto: SetChecklistDto) {
    await this.loadWorkable(t, id);
    return found(await this.orders.findOneAndUpdate({ _id: id, ...this.woScope(t) }, { checklist: dto.items }, { returnDocument: 'after' }).lean(), 'Work order');
  }

  async setLabor(t: TenantContext, id: string, laborHours: number) {
    const job = await this.loadWorkable(t, id, { billing: true });
    const laborRate = job.laborRate || (await this.rateFor(job));
    const updated = found(await this.orders.findOneAndUpdate({ _id: id, ...this.woScope(t) }, { laborHours, laborRate }, { returnDocument: 'after' }).lean(), 'Work order');
    return this.refreshTotal(updated);
  }

  async addPhoto(t: TenantContext, id: string, dto: AddPhotoDto) {
    await this.loadWorkable(t, id);
    const updated = await this.orders
      .findOneAndUpdate(
        { _id: id, ...this.woScope(t), [`photos.${MAX_PHOTOS - 1}`]: { $exists: false } },
        { $push: { photos: { url: dto.url, publicId: dto.publicId, kind: 'image' } } },
        { returnDocument: 'after' },
      )
      .lean();
    if (!updated) throw new BadRequestException(`A work order holds at most ${MAX_PHOTOS} photos`);
    return updated;
  }

  async addPart(t: TenantContext, user: AuthUser, id: string, dto: AddPartDto) {
    const job = await this.loadWorkable(t, id, { billing: true });
    const product = found(await this.products.findOne({ _id: dto.productId, organizationId: t.organizationId }).lean(), 'Product');
    await this.conn.transaction(async (session) => {
      await this.stock.consume(
        { organizationId: t.organizationId, branchId: String(job.branchId), productId: dto.productId, quantity: dto.quantity },
        { refType: 'work_order', refId: id, actorId: user.id },
        session,
      );
      const r = await this.orders.updateOne(
        { _id: id, status: { $nin: CLOSED }, paymentStatus: { $in: ['unpaid', 'not_billable'] } },
        { $push: { partsUsed: { productId: product._id, name: product.name, quantity: dto.quantity, unitCost: product.cost ?? 0, unitPrice: product.price } } },
        { session },
      );
      // A concurrent close or payment aborts the transaction, which also rolls the stock back.
      if (r.matchedCount === 0) throw new ConflictException('This job can no longer be changed');
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'work-order.part-add', entity: 'WorkOrder', entityId: id, data: { productId: dto.productId, quantity: dto.quantity } });
    return this.refreshTotal(await this.load(t, id));
  }

  async removePart(t: TenantContext, user: AuthUser, id: string, index: number) {
    const job = await this.loadWorkable(t, id, { billing: true });
    const part = job.partsUsed?.[index];
    if (!part) throw new BadRequestException('No part at that position');
    await this.conn.transaction(async (session) => {
      // Matching on the line itself keeps a concurrent removal from deleting the wrong row.
      const match = { _id: id, status: { $nin: CLOSED }, [`partsUsed.${index}.productId`]: part.productId, [`partsUsed.${index}.quantity`]: part.quantity };
      const r = await this.orders.updateOne(match, { $unset: { [`partsUsed.${index}`]: 1 } }, { session });
      if (r.matchedCount === 0) throw new ConflictException('The parts list changed; reload and try again');
      await this.orders.updateOne({ _id: id }, { $pull: { partsUsed: null } } as never, { session });
      await this.stock.restock(
        { organizationId: t.organizationId, branchId: String(job.branchId), productId: String(part.productId), quantity: part.quantity! },
        { refType: 'work_order', refId: id, actorId: user.id },
        session,
      );
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'work-order.part-remove', entity: 'WorkOrder', entityId: id, data: { productId: String(part.productId), quantity: part.quantity } });
    return this.refreshTotal(await this.load(t, id));
  }

  async history(t: TenantContext, q: ServiceHistoryQueryDto) {
    if (!q.unitId && !q.customerId && !q.vin) throw new BadRequestException('Provide unitId, customerId or vin');
    const filter: Record<string, unknown> = { ...this.woScope(t), status: 'completed' };
    if (q.unitId) filter.unitId = oid(q.unitId);
    if (q.customerId) filter.customerId = oid(q.customerId);
    if (q.vin) {
      const unitIds = await this.units.find({ ...scope(t), vin: q.vin.trim().toUpperCase() }).distinct('_id');
      filter.unitId = { $in: unitIds };
    }
    return paginate(this.orders, filter, q, { sortable: ['completedAt'], defaultSort: { completedAt: -1 }, populate: { path: 'mechanicId', select: 'name' } });
  }

  /* ------------------------------------------------------------- internals */

  private async assertMechanic(organizationId: string | Types.ObjectId, mechanicId: string, branchId: string) {
    const m = await this.memberships.findOne({ organizationId, userId: mechanicId, role: 'mechanic', status: 'active' }).lean();
    const covers = m && (m.branchIds.length === 0 || m.branchIds.some((b) => String(b) === branchId));
    if (!covers) throw new BadRequestException('That mechanic is not active at this branch');
  }

  private async rateFor(job: Job) {
    if (!job.mechanicId) return DEFAULT_LABOR_RATE_CENTS;
    const m = await this.memberships.findOne({ organizationId: job.organizationId, userId: job.mechanicId, role: 'mechanic' }).select('hourlyRateCents').lean();
    return m?.hourlyRateCents || DEFAULT_LABOR_RATE_CENTS;
  }

  /** Keeps `total` current while a job sits in `ready` and parts or labour change. */
  private async refreshTotal(job: Job): Promise<Job> {
    if (job.status !== 'ready') return job;
    const total = sum(buildLines(job, await this.offerings.find({ _id: { $in: job.serviceIds } }).lean()));
    return (await this.orders.findOneAndUpdate({ _id: job._id, status: 'ready' }, { total }, { returnDocument: 'after' }).lean()) ?? job;
  }

  /** Applies a validated status move with its side effects in one transaction (optimistic on the current status). */
  private async transition(job: Job, to: Status, actorId: string): Promise<Job> {
    const set: Record<string, unknown> = { status: to };
    const now = new Date();

    if (to === 'ready') {
      const laborRate = job.laborRate || (await this.rateFor(job));
      set.laborRate = laborRate;
      set.total = sum(buildLines({ ...job, laborRate }, await this.offerings.find({ _id: { $in: job.serviceIds } }).lean()));
    }
    if (to === 'completed') {
      set.completedAt = now;
      if (job.unitId) set.paymentStatus = 'not_billable';
    }

    const updated = await this.conn.transaction(async (session) => {
      const doc = await this.orders
        .findOneAndUpdate({ _id: job._id, status: job.status }, { $set: set, $push: { statusHistory: { status: to, at: now, by: actorId } } }, { returnDocument: 'after', session })
        .lean();
      if (!doc) throw new ConflictException('The job changed in the meantime; reload and try again');

      if (to === 'cancelled') {
        for (const p of job.partsUsed ?? []) {
          await this.stock.restock(
            { organizationId: String(job.organizationId), branchId: String(job.branchId), productId: String(p.productId), quantity: p.quantity! },
            { refType: 'work_order', refId: String(job._id), actorId },
            session,
          );
        }
      }
      if (job.unitId && (to === 'cancelled' || to === 'completed')) {
        await this.units.updateOne({ _id: job.unitId, status: 'maintenance' }, { status: 'available' }, { session });
        if (to === 'completed') await this.units.updateOne({ _id: job.unitId }, { $max: { mileage: job.mileage } }, { session });
      }
      if (to === 'completed' && job.garageVehicleId) {
        await this.garage.updateOne({ _id: job.garageVehicleId }, { $set: { lastServiceAt: now }, $max: { mileage: job.mileage } }, { session });
      }
      return doc;
    });

    if (job.customerId && to === 'ready') {
      await this.notifications.notify({
        userId: String(job.customerId),
        organizationId: String(job.organizationId),
        kind: 'service',
        title: `Your ${job.vehicle} is ready`,
        body: `Service ${job.number} is finished. Total due: $${((updated.total ?? 0) / 100).toFixed(2)}.`,
        link: '/account/service',
        email: true,
      });
    } else if (job.customerId && to === 'cancelled' && actorId !== String(job.customerId)) {
      await this.notifications.notify({
        userId: String(job.customerId),
        organizationId: String(job.organizationId),
        kind: 'service',
        title: `Service ${job.number} was cancelled`,
        link: '/account/service',
      });
    }
    return updated;
  }

  /* --------------------------------------------------------- payment hooks */

  private async onPaid(p: { _id: unknown; workOrderId?: unknown }, session: ClientSession) {
    if (!p.workOrderId) return;
    const job = await this.orders.findOneAndUpdate({ _id: p.workOrderId, paymentStatus: { $ne: 'paid' } }, { paymentStatus: 'paid', paymentId: p._id }, { returnDocument: 'after', session }).lean();
    // Already settled by an earlier delivery of the same webhook.
    if (!job?.customerId) return;
    const lines = buildLines(job, await this.offerings.find({ _id: { $in: job.serviceIds } }).session(session).lean());
    const customer = await this.users.findById(job.customerId).session(session).lean();
    const company = customer?.company?.name ? customer.company : null;
    const subtotal = sum(lines);
    await this.invoices.create(
      [
        {
          number: await this.refs.next('invoice'),
          organizationId: job.organizationId,
          customerId: job.customerId,
          paymentId: p._id as Types.ObjectId,
          source: 'work_order' as const,
          sourceId: String(job._id),
          billTo: {
            name: customer?.name,
            email: customer?.email,
            company: company?.name,
            taxId: company?.taxId,
            address: company?.billingAddress ?? customer?.defaultAddress ?? null,
          },
          lines: lines.map((l) => ({ description: l.name, quantity: l.quantity, unitPrice: l.unitAmount, total: l.unitAmount * l.quantity })),
          subtotal,
          tax: 0,
          total: subtotal,
          status: 'paid' as const,
        },
      ],
      { session },
    );
    await this.notifications.notify({
      userId: String(job.customerId),
      organizationId: String(job.organizationId),
      kind: 'service',
      title: `Payment received for ${job.number}`,
      body: 'Thank you. Your invoice is available in your account.',
      link: '/account/service',
      dedupeKey: `work-order-paid:${String(job._id)}`,
    });
  }

  private async onRefunded(p: { _id: unknown; workOrderId?: unknown; amount: number }, refundAmount: number, session: ClientSession) {
    if (!p.workOrderId) return;
    const pay = await this.payments.findById(p._id).session(session).lean();
    const full = pay?.status === 'refunded' || (pay?.refundedAmount ?? 0) >= p.amount || refundAmount >= p.amount;
    if (!full) return;
    await this.orders.updateOne({ _id: p.workOrderId, paymentStatus: 'paid' }, { paymentStatus: 'refunded' }, { session });
    await this.invoices.updateOne({ source: 'work_order', sourceId: String(p.workOrderId as Types.ObjectId), status: 'paid' }, { status: 'refunded' }, { session });
  }

  /* ------------------------------------------------------------------ cron */

  /** Reminds owners of bikes past their service mileage or a year since last service; once per bike per month. */
  private async notifyServiceDue(): Promise<number> {
    const yearAgo = new Date();
    yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
    const month = new Date().toISOString().slice(0, 7);
    let count = 0;
    const due = this.garage
      .find({
        $or: [
          { $expr: { $and: [{ $ne: ['$nextServiceDueMi', null] }, { $gte: ['$mileage', '$nextServiceDueMi'] }] } },
          { lastServiceAt: { $lt: yearAgo } },
        ],
      })
      .lean()
      .cursor();
    for await (const v of due) {
      await this.notifications.notify({
        userId: String(v.customerId),
        kind: 'service',
        title: `Service due: ${v.nickname || `${v.year} ${v.make} ${v.model}`}`,
        body: 'Your motorcycle is due for service. Book a visit with a nearby shop.',
        link: '/service',
        dedupeKey: `service-due:${String(v._id)}:${month}`,
      });
      count++;
    }
    this.logger.log(`service-due reminders: ${count}`);
    return count;
  }
}
