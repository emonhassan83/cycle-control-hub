import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type {
  Booking,
  Branch,
  GarageVehicle,
  InventoryUnit,
  Notification,
  Order,
  Organization,
  Payment,
  Plan,
  Review,
  StockLevel,
  Subscription,
  UnitDayLock,
  User,
  VehicleModel,
  WorkOrder,
} from '../../database/models.js';

/* All dates are UTC, matching how bookings and day locks are stored. */
const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const monthKey = (d: Date) => d.toISOString().slice(0, 7);
/** The last `n` calendar months, oldest first, as `YYYY-MM`. */
const lastMonths = (n: number, now = new Date()) =>
  Array.from({ length: n }, (_, i) => monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1))));
const monthStart = (key: string) => new Date(`${key}-01T00:00:00.000Z`);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Payments that actually took money (refunds are netted out where it matters). */
const PAID_PAYMENT = ['succeeded', 'partially_refunded', 'refunded'];
const PAID_ORDER: Order['status'][] = ['paid', 'processing', 'shipped', 'ready_for_pickup', 'delivered'];
const LIVE_BOOKING: Booking['status'][] = ['confirmed', 'checked_out', 'returned', 'completed'];
const OPEN_WORK_ORDER: WorkOrder['status'][] = ['requested', 'scheduled', 'inspecting', 'awaiting_parts', 'in_progress', 'quality_check', 'ready'];
const net = { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] };

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(M.Payment) private readonly payments: Model<Payment>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.Order) private readonly orders: Model<Order>,
    @InjectModel(M.WorkOrder) private readonly workOrders: Model<WorkOrder>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.UnitDayLock) private readonly locks: Model<UnitDayLock>,
    @InjectModel(M.StockLevel) private readonly stock: Model<StockLevel>,
    @InjectModel(M.Review) private readonly reviews: Model<Review>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.GarageVehicle) private readonly garage: Model<GarageVehicle>,
    @InjectModel(M.Notification) private readonly notifications: Model<Notification>,
    @InjectModel(M.Subscription) private readonly subscriptions: Model<Subscription>,
    @InjectModel(M.Plan) private readonly plans: Model<Plan>,
  ) {}

  /* ---------------------------------------------------------------- admin */

  async adminOverview() {
    const now = new Date();
    const since30 = addDays(now, -30);
    const months = lastMonths(12, now);
    const paid = { status: { $in: PAID_PAYMENT }, paidAt: { $ne: null } };

    const [gmv, fees, monthly, topOrgs, orgCounts, userCounts, activeBookings, orders30] = await Promise.all([
      this.payments.aggregate<{ total: number; last30: number }>([
        { $match: paid },
        { $group: { _id: null, total: { $sum: net }, last30: { $sum: { $cond: [{ $gte: ['$paidAt', since30] }, net, 0] } } } },
      ]),
      this.payments.aggregate<{ fees: number }>([{ $match: paid }, { $unwind: '$transfers' }, { $group: { _id: null, fees: { $sum: { $ifNull: ['$transfers.fee', 0] } } } }]),
      this.payments.aggregate<{ _id: { m: string; purpose: string }; amount: number }>([
        { $match: { ...paid, paidAt: { $gte: monthStart(months[0]!) } } },
        { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, purpose: '$purpose' }, amount: { $sum: net } } },
      ]),
      this.payments.aggregate<{ _id: Types.ObjectId; gross: number; payments: number }>([
        { $match: paid },
        { $unwind: '$transfers' },
        { $group: { _id: '$transfers.organizationId', gross: { $sum: { $ifNull: ['$transfers.gross', 0] } }, payments: { $sum: 1 } } },
        { $sort: { gross: -1 } },
        { $limit: 5 },
      ]),
      this.orgs.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.users.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      this.bookings.countDocuments({ status: { $in: ['confirmed', 'checked_out'] } }),
      this.orders.countDocuments({ status: { $in: PAID_ORDER }, createdAt: { $gte: since30 } }),
    ]);

    const names = await this.orgs.find({ _id: { $in: topOrgs.map((o) => o._id) } }).select('name').lean();
    const purposes = ['order', 'booking', 'work_order', 'subscription'] as const;
    const toMap = (rows: { _id: string; n: number }[]) => Object.fromEntries(rows.map((r) => [r._id, r.n]));

    return {
      gmv: { total: gmv[0]?.total ?? 0, last30Days: gmv[0]?.last30 ?? 0 },
      platformFees: fees[0]?.fees ?? 0,
      organizationsByStatus: toMap(orgCounts),
      usersByRole: toMap(userCounts),
      activeBookings,
      ordersLast30Days: orders30,
      revenueByMonth: months.map((month) => {
        const row: Record<string, number | string> = { month, total: 0 };
        for (const p of purposes) {
          const amount = monthly.find((m) => m._id.m === month && m._id.purpose === p)?.amount ?? 0;
          row[p] = amount;
          row.total = (row.total as number) + amount;
        }
        return row;
      }),
      topOrganizations: topOrgs.map((o) => ({
        organizationId: String(o._id),
        name: names.find((n) => String(n._id) === String(o._id))?.name ?? 'Unknown',
        gross: o.gross,
        payments: o.payments,
      })),
    };
  }

  /* --------------------------------------------------------- org overview */

  async orgOverview(t: TenantContext) {
    const now = new Date();
    const today = startOfDay(now);
    const sc = scope(t);
    const [revenueByMonth, utilization, bookingsByStatus, topModels, lowStock, upcomingPickups, workOrdersByStatus, rating] = await Promise.all([
      this.orgRevenueByMonth(t),
      this.fleetUtilization(t),
      this.bookings.aggregate<{ _id: string; n: number }>([{ $match: sc }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.bookings.aggregate<{ _id: Types.ObjectId; bookings: number }>([
        { $match: { ...sc, status: { $in: LIVE_BOOKING } } },
        { $group: { _id: '$modelId', bookings: { $sum: 1 } } },
        { $sort: { bookings: -1 } },
        { $limit: 5 },
      ]),
      this.lowStockCount(t),
      this.bookings.countDocuments({ ...sc, status: 'confirmed', start: { $gte: today, $lt: addDays(today, 7) } }),
      this.workOrders.aggregate<{ _id: string; n: number }>([{ $match: { ...sc, status: { $in: OPEN_WORK_ORDER } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.reviews.aggregate<{ avg: number; n: number }>([
        { $match: { ...scope(t, { branchField: false }), status: 'published' } },
        { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
      ]),
    ]);

    const modelDocs = await this.models.find({ _id: { $in: topModels.map((m) => m._id) } }).select('make model year').lean();
    return {
      revenueByMonth,
      fleetUtilization: { windowDays: 30, percent: utilization.percent, lockedUnitDays: utilization.locked, availableUnitDays: utilization.capacity },
      bookingsByStatus: Object.fromEntries(bookingsByStatus.map((r) => [r._id, r.n])),
      topModels: topModels.map((m) => {
        const doc = modelDocs.find((d) => String(d._id) === String(m._id));
        return { modelId: String(m._id), name: doc ? `${doc.year} ${doc.make} ${doc.model}` : 'Unknown', bookings: m.bookings };
      }),
      lowStockCount: lowStock,
      upcomingPickups,
      openWorkOrdersByStatus: Object.fromEntries(workOrdersByStatus.map((r) => [r._id, r.n])),
      averageRating: { average: rating[0] ? Math.round(rating[0].avg * 100) / 100 : 0, count: rating[0]?.n ?? 0 },
    };
  }

  async orgBranches(t: TenantContext) {
    const since30 = addDays(new Date(), -30);
    const sc = scope(t);
    const [branches, utilization, orders, bookings, services] = await Promise.all([
      this.branches.find(scope(t, { branchField: '_id' })).select('name city').sort({ name: 1 }).lean(),
      this.fleetUtilization(t),
      this.orders.aggregate<{ _id: Types.ObjectId; amount: number }>([
        { $match: { ...sc, status: { $in: PAID_ORDER }, paidAt: { $gte: since30 } } },
        { $group: { _id: '$branchId', amount: { $sum: { $subtract: ['$total', { $ifNull: ['$refundedTotal', 0] }] } } } },
      ]),
      this.bookings.aggregate<{ _id: Types.ObjectId; amount: number }>([
        { $match: { ...sc, status: { $in: LIVE_BOOKING }, createdAt: { $gte: since30 } } },
        { $group: { _id: '$branchId', amount: { $sum: { $ifNull: ['$pricing.total', 0] } } } },
      ]),
      this.workOrders.aggregate<{ _id: Types.ObjectId; amount: number }>([
        { $match: { ...sc, paymentStatus: 'paid', updatedAt: { $gte: since30 } } },
        { $group: { _id: '$branchId', amount: { $sum: '$total' } } },
      ]),
    ]);
    const pick = (rows: { _id: Types.ObjectId; amount: number }[], id: Types.ObjectId) => rows.find((r) => String(r._id) === String(id))?.amount ?? 0;
    return branches.map((b) => {
      const u = utilization.byBranch.get(String(b._id)) ?? { locked: 0, units: 0 };
      const revenue = { rentals: pick(bookings, b._id), orders: pick(orders, b._id), services: pick(services, b._id) };
      return {
        branchId: String(b._id),
        name: b.name,
        city: b.city,
        revenueLast30Days: { ...revenue, total: revenue.rentals + revenue.orders + revenue.services },
        fleetSize: u.units,
        utilizationPercent: u.units ? round1((u.locked / (u.units * 30)) * 100) : 0,
      };
    });
  }

  /* ---------------------------------------------------------- staff, mechanic */

  async staffOverview(t: TenantContext) {
    const today = startOfDay(new Date());
    const tomorrow = addDays(today, 1);
    const sc = scope(t);
    const [pickups, returns, toFulfil, lowStock, openWorkOrders] = await Promise.all([
      this.bookings.countDocuments({ ...sc, status: 'confirmed', start: { $gte: today, $lt: tomorrow } }),
      this.bookings.countDocuments({ ...sc, status: 'checked_out', end: { $gte: today, $lt: tomorrow } }),
      this.orders.countDocuments({ ...sc, status: { $in: ['paid', 'processing'] } }),
      this.lowStockCount(t),
      this.workOrders.countDocuments({ ...sc, status: { $in: OPEN_WORK_ORDER } }),
    ]);
    return { todayPickups: pickups, todayReturns: returns, ordersToFulfil: toFulfil, lowStockItems: lowStock, openWorkOrders };
  }

  async mechanicOverview(t: TenantContext) {
    const now = new Date();
    const today = startOfDay(now);
    const weekStart = addDays(today, -((today.getUTCDay() + 6) % 7)); // Monday
    const mine = { ...scope(t), mechanicId: new Types.ObjectId(t.userId) };
    const [open, week, upcoming] = await Promise.all([
      this.workOrders.aggregate<{ _id: string; n: number }>([{ $match: { ...mine, status: { $in: OPEN_WORK_ORDER } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.workOrders.aggregate<{ jobs: number; hours: number }>([
        { $match: { ...mine, status: 'completed', completedAt: { $gte: weekStart } } },
        { $group: { _id: null, jobs: { $sum: 1 }, hours: { $sum: '$laborHours' } } },
      ]),
      this.workOrders
        .find({ ...mine, status: 'scheduled', scheduledFor: { $gte: now } })
        .sort({ scheduledFor: 1 })
        .limit(5)
        .select('number vehicle status priority scheduledFor')
        .lean(),
    ]);
    return {
      openJobsByStatus: Object.fromEntries(open.map((r) => [r._id, r.n])),
      completedThisWeek: week[0]?.jobs ?? 0,
      laborHoursThisWeek: round1(week[0]?.hours ?? 0),
      upcomingScheduled: upcoming,
    };
  }

  /* ------------------------------------------------------------- customer */

  async customerDashboard(user: AuthUser) {
    const today = startOfDay(new Date());
    const [nextBooking, recentOrders, vehicles, unread, subscription] = await Promise.all([
      this.bookings
        .findOne({ customerId: user.id, status: 'confirmed', start: { $gte: today } })
        .sort({ start: 1 })
        .select('reference modelId branchId start end pickupTime status pricing.total')
        .lean(),
      this.orders.find({ customerId: user.id, status: { $nin: ['pending_payment', 'expired'] } }).sort({ createdAt: -1 }).limit(3).select('number status total createdAt items.name').lean(),
      this.garage.find({ customerId: user.id, nextServiceDueMi: { $ne: null } }).lean(),
      this.notifications.countDocuments({ userId: user.id, readAt: null }),
      this.subscriptions.findOne({ userId: user.id, status: { $in: ['active', 'trialing', 'past_due'] } }).sort({ createdAt: -1 }).lean(),
    ]);

    const [model, branch, plan] = await Promise.all([
      nextBooking ? this.models.findById(nextBooking.modelId).select('make model year').lean() : null,
      nextBooking ? this.branches.findById(nextBooking.branchId).select('name city').lean() : null,
      subscription ? this.plans.findOne({ code: subscription.planCode }).select('code name').lean() : null,
    ]);
    // Due within 500 miles (or overdue).
    const dueForService = vehicles
      .filter((v) => (v.nextServiceDueMi ?? Infinity) - v.mileage <= 500)
      .map((v) => ({ id: String(v._id), nickname: v.nickname, make: v.make, model: v.model, year: v.year, mileage: v.mileage, nextServiceDueMi: v.nextServiceDueMi, milesRemaining: (v.nextServiceDueMi ?? 0) - v.mileage }));

    return {
      nextBooking: nextBooking && {
        ...nextBooking,
        vehicle: model ? `${model.year} ${model.make} ${model.model}` : null,
        branch: branch ? { name: branch.name, city: branch.city } : null,
      },
      recentOrders,
      garageDueForService: dueForService,
      unreadNotifications: unread,
      subscription: subscription && {
        planCode: subscription.planCode,
        planName: plan?.name ?? subscription.planCode,
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      },
    };
  }

  /* -------------------------------------------------------------- helpers */

  /** Net payout per month for the org (transfer net, after platform commission), split by source. */
  private async orgRevenueByMonth(t: TenantContext) {
    const orgId = new Types.ObjectId(t.organizationId);
    const months = lastMonths(12);
    const rows = await this.payments.aggregate<{ _id: { m: string; purpose: string }; amount: number }>([
      { $match: { 'transfers.organizationId': orgId, status: { $in: PAID_PAYMENT }, paidAt: { $gte: monthStart(months[0]!) } } },
      { $unwind: '$transfers' },
      { $match: { 'transfers.organizationId': orgId } },
      { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, purpose: '$purpose' }, amount: { $sum: { $ifNull: ['$transfers.net', 0] } } } },
    ]);
    const get = (month: string, purpose: string) => rows.find((r) => r._id.m === month && r._id.purpose === purpose)?.amount ?? 0;
    return months.map((month) => {
      const rentals = get(month, 'booking');
      const orders = get(month, 'order');
      const services = get(month, 'work_order');
      return { month, rentals, orders, services, total: rentals + orders + services };
    });
  }

  /** Locked unit-days ÷ rental unit-days over the last 30 days, overall and per branch. Locks are matched by the org's own units. */
  private async fleetUtilization(t: TenantContext) {
    const today = startOfDay(new Date());
    const units = await this.units
      .find({ ...scope(t), purpose: { $in: ['rental', 'both'] }, status: { $nin: ['retired', 'sold'] } })
      .select('branchId')
      .lean();
    const locks = units.length
      ? await this.locks.aggregate<{ _id: Types.ObjectId; n: number }>([
          {
            $match: {
              organizationId: new Types.ObjectId(t.organizationId),
              unitId: { $in: units.map((u) => u._id) },
              day: { $gte: dayKey(addDays(today, -29)), $lte: dayKey(today) },
              expiresAt: null, // unpaid holds are not utilization
            },
          },
          { $group: { _id: '$unitId', n: { $sum: 1 } } },
        ])
      : [];
    const lockedByUnit = new Map(locks.map((l) => [String(l._id), l.n]));
    const byBranch = new Map<string, { locked: number; units: number }>();
    let locked = 0;
    for (const u of units) {
      const n = lockedByUnit.get(String(u._id)) ?? 0;
      locked += n;
      const b = byBranch.get(String(u.branchId)) ?? { locked: 0, units: 0 };
      b.locked += n;
      b.units += 1;
      byBranch.set(String(u.branchId), b);
    }
    const capacity = units.length * 30;
    return { percent: capacity ? round1((locked / capacity) * 100) : 0, locked, capacity, byBranch };
  }

  private lowStockCount(t: TenantContext) {
    return this.stock.countDocuments({ ...scope(t), $expr: { $lte: [{ $subtract: ['$onHand', '$reserved'] }, '$reorderPoint'] } });
  }
}
