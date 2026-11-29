import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type Connection, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { Paginated } from '../../common/http.js';
import { paginate } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Booking, InventoryUnit, User } from '../../database/models.js';
import { AuditService, NotificationsService } from '../core/core.module.js';
import { PaymentsService } from '../payments/payments.service.js';
import { RentalAvailability } from './availability.service.js';
import { bookingDays } from './bookings.service.js';
import { parseDay, settleReturn } from './pricing.js';
import type { CancelBookingDto, CheckoutBookingDto, OrgBookingQueryDto, ReturnBookingDto, UpdateBookingDto } from './rentals.dto.js';
import { todayDay } from './rentals.service.js';

const LIST_POPULATE = [
  { path: 'customerId', select: 'name email phone' },
  { path: 'modelId', select: 'make model year slug category media' },
  { path: 'unitId', select: 'plate vin color' },
];

/** Staff never need the full VIN in lists; show the last six characters only. */
function maskVin<T>(booking: T): T {
  const unit = (booking as { unitId?: { vin?: string } | null }).unitId;
  if (unit && typeof unit === 'object' && 'vin' in unit) {
    const { vin, ...rest } = unit;
    (booking as { unitId: unknown }).unitId = { ...rest, vinLast6: (vin ?? '').slice(-6) };
  }
  return booking;
}

/**
 * Business-side booking operations: board, handover (checkout) and return.
 * Every query starts from `scope(t)`, so other organizations' and unassigned branches' bookings are 404.
 */
@Injectable()
export class OrgBookingsService {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.User) private readonly users: Model<User>,
    private readonly availability: RentalAvailability,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(t: TenantContext, q: OrgBookingQueryDto) {
    const filter: Record<string, unknown> = scope(t);
    if (q.status) filter.status = q.status;
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = new Types.ObjectId(q.branchId);
    }
    // Overlap with [from, to]: the booking ends after `from` and starts on or before `to`.
    if (q.from) filter.end = { $gt: parseDay(q.from) };
    if (q.to) filter.start = { $lte: parseDay(q.to) };
    const page = await paginate(this.bookings, filter, q, {
      sortable: ['start', 'end', 'createdAt', 'reference'],
      defaultSort: { start: -1 },
      searchFields: ['reference'],
      populate: LIST_POPULATE,
    });
    return new Paginated(page.data.map(maskVin), page.meta);
  }

  /** Today's pickups, due returns and overdue returns in the caller's branches (UTC day). */
  async today(t: TenantContext) {
    const today = parseDay(todayDay());
    const find = (extra: Record<string, unknown>) =>
      this.bookings
        .find({ ...scope(t), ...extra })
        .populate(LIST_POPULATE)
        .sort({ pickupTime: 1, start: 1 })
        .lean()
        .then((rows) => rows.map(maskVin));
    const [pickups, returns, overdue] = await Promise.all([
      find({ status: 'confirmed', start: today }),
      find({ status: 'checked_out', end: today }),
      find({ status: 'checked_out', end: { $lt: today } }),
    ]);
    return { date: todayDay(), pickups, returns, overdue };
  }

  async get(t: TenantContext, id: string) {
    return found(
      await this.bookings
        .findOne({ _id: id, ...scope(t) })
        .populate('customerId', 'name email phone avatarUrl dateOfBirth licence')
        .populate('modelId', 'make model year slug category media')
        .populate('branchId', 'name slug city state address phone')
        .populate('unitId', 'plate vin color mileage status')
        .lean(),
      'Booking',
    );
  }

  private async load(t: TenantContext, id: string) {
    return found(await this.bookings.findOne({ _id: id, ...scope(t) }).lean(), 'Booking');
  }

  /** Notes, and moving the booking to another unit of the same model at the same branch. */
  async update(t: TenantContext, user: AuthUser, id: string, dto: UpdateBookingDto) {
    const booking = await this.load(t, id);

    if (dto.unitId && !booking.unitId.equals(dto.unitId)) {
      if (!['pending_payment', 'confirmed'].includes(booking.status)) throw new ConflictException('Only upcoming bookings can be moved to another unit');
      const unit = found(
        await this.units.findOne({ _id: dto.unitId, organizationId: booking.organizationId, ...this.availability.fleetFilter(booking.branchId, booking.modelId) }).lean(),
        'Unit',
      );
      const days = bookingDays(booking);
      const expiresAt = booking.status === 'pending_payment' ? (booking.holdExpiresAt ?? null) : null;
      const moved = await this.availability.withLockRetry(unit._id, days, () =>
        this.conn.transaction(async (session) => {
          const res = await this.bookings.updateOne({ _id: booking._id, status: booking.status, unitId: booking.unitId }, { unitId: unit._id }, { session });
          if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');
          await this.availability.deleteBookingLocks(booking._id, session);
          await this.availability.insertLocks({ unitId: unit._id, bookingId: booking._id, organizationId: booking.organizationId, days, expiresAt }, session);
        }),
      );
      if (!moved) throw new ConflictException('That motorcycle is not available for those dates');
    }
    if (dto.notes !== undefined) await this.bookings.updateOne({ _id: booking._id }, { notes: dto.notes });

    await this.audit.log({
      actor: user,
      organizationId: t.organizationId,
      action: 'booking.update',
      entity: 'Booking',
      entityId: id,
      data: { fields: Object.keys(dto), fromUnitId: dto.unitId ? String(booking.unitId) : undefined },
    });
    return this.get(t, id);
  }

  /** Handover: licence verified, deposit hold placed, inspection recorded, unit marked rented. */
  async checkout(t: TenantContext, user: AuthUser, id: string, dto: CheckoutBookingDto) {
    const booking = await this.load(t, id);
    if (booking.status !== 'confirmed') throw new ConflictException('Only confirmed bookings can be handed over');

    let depositStatus = booking.depositStatus;
    let depositPaymentIntentId = booking.depositPaymentIntentId;
    if (booking.deposit > 0 && booking.depositStatus !== 'held') {
      const hold = await this.payments.holdDeposit(id);
      if (hold.status === 'failed') {
        await this.bookings.updateOne({ _id: booking._id }, { depositStatus: 'failed' });
        throw new HttpException('Deposit hold failed', HttpStatus.PAYMENT_REQUIRED);
      }
      depositStatus = hold.status;
      depositPaymentIntentId = hold.paymentIntentId;
    }

    const now = new Date();
    await this.conn.transaction(async (session) => {
      const res = await this.bookings.updateOne(
        { _id: booking._id, status: 'confirmed' },
        {
          status: 'checked_out',
          licenseVerified: true,
          depositStatus,
          depositPaymentIntentId,
          checkout: { at: now, by: user.id, odometer: dto.odometer, fuelPercent: dto.fuelPercent, checklist: dto.checklist ?? [], photos: dto.photos ?? [], notes: dto.notes ?? '' },
        },
        { session },
      );
      if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');
      await this.users.updateOne(
        { _id: booking.customerId },
        { 'licence.verifiedAt': now, 'licence.verifiedBy': user.id, ...(dto.licenceNumber ? { 'licence.number': dto.licenceNumber } : {}) },
        { session },
      );
      await this.units.updateOne({ _id: booking.unitId }, { status: 'rented' }, { session });
    });

    await this.audit.log({
      actor: user,
      organizationId: t.organizationId,
      action: 'booking.checkout',
      entity: 'Booking',
      entityId: id,
      data: { odometer: dto.odometer, depositStatus, unitId: String(booking.unitId) },
    });
    return this.get(t, id);
  }

  /**
   * Return: records the inspection, settles overage + damage against the deposit, frees the unit.
   * Settlement happens synchronously, so the booking goes straight to `completed` (the
   * intermediate `returned` status is not used in v1).
   */
  async returnBooking(t: TenantContext, user: AuthUser, id: string, dto: ReturnBookingDto) {
    const booking = await this.load(t, id);
    if (booking.status !== 'checked_out') throw new ConflictException('Only checked-out bookings can be returned');
    const startOdometer = booking.checkout?.odometer ?? 0;
    if (dto.odometer < startOdometer) throw new BadRequestException(`Odometer cannot be below the handover reading (${startOdometer})`);

    const held = booking.depositStatus === 'held';
    const settlement = settleReturn({
      milesDriven: dto.odometer - startOdometer,
      mileageLimit: booking.pricing?.mileageLimit ?? 0,
      overagePerMile: booking.pricing?.overagePerMile ?? 0,
      damageCharge: dto.damageCharge ?? 0,
      deposit: held ? booking.deposit : 0,
    });

    let depositStatus = booking.depositStatus;
    let captured = 0;
    if (held) {
      const result = settlement.charge > 0 ? await this.payments.captureDeposit(id, settlement.charge) : await this.payments.releaseDeposit(id);
      depositStatus = result.status;
      captured = result.status === 'captured' ? (result.amountCaptured ?? settlement.charge) : 0;
    }

    const now = new Date();
    const needsService = (dto.checklist ?? []).some((c) => c.result === 'fail');
    await this.conn.transaction(async (session) => {
      const res = await this.bookings.updateOne(
        { _id: booking._id, status: 'checked_out' },
        {
          status: 'completed',
          depositStatus,
          return: {
            inspection: { at: now, by: user.id, odometer: dto.odometer, fuelPercent: dto.fuelPercent, checklist: dto.checklist ?? [], photos: dto.photos ?? [], notes: dto.notes ?? '' },
            milesDriven: dto.odometer - startOdometer,
            extraMiles: settlement.extraMiles,
            overageCharge: settlement.overageCharge,
            damageCharge: dto.damageCharge ?? 0,
            damageNotes: dto.damageNotes ?? '',
          },
        },
        { session },
      );
      if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');
      await this.units.updateOne({ _id: booking.unitId }, { status: needsService ? 'maintenance' : 'available', mileage: dto.odometer }, { session });
      // Early returns free the remaining days for other customers.
      await this.availability.deleteBookingLocks(booking._id, session, todayDay());
    });

    const shortfall = settlement.owed - captured;
    if (shortfall > 0 || depositStatus === 'failed') {
      await this.notifications.notifyOrganization(t.organizationId, ['owner'], {
        kind: 'booking',
        title: `Uncollected charges on ${booking.reference}`,
        body: `$${(shortfall / 100).toFixed(2)} of overage/damage could not be taken from the deposit (deposit ${depositStatus}).`,
        link: `/staff/bookings/${booking.reference}`,
        dedupeKey: `booking-shortfall:${id}`,
      });
    }
    await this.audit.log({
      actor: user,
      organizationId: t.organizationId,
      action: 'booking.return',
      entity: 'Booking',
      entityId: id,
      data: { odometer: dto.odometer, ...settlement, captured, depositStatus, unitStatus: needsService ? 'maintenance' : 'available' },
    });
    return { booking: await this.get(t, id), settlement: { ...settlement, captured, depositStatus } };
  }

  /**
   * Cancels an upcoming booking, optionally refunding part or all of the payment. On an already
   * cancelled booking a `refundAmount` issues the refund only (e.g. "refund needed" notifications).
   */
  async cancel(t: TenantContext, user: AuthUser, id: string, dto: CancelBookingDto) {
    const booking = await this.load(t, id);
    const refundOnly = booking.status === 'cancelled' && !!dto.refundAmount;
    if (!refundOnly && !['pending_payment', 'confirmed'].includes(booking.status)) throw new ConflictException('This booking can no longer be cancelled');
    if (dto.refundAmount) {
      if (!booking.paymentId || booking.status === 'pending_payment') throw new BadRequestException('This booking has no payment to refund');
      if (dto.refundAmount > (booking.pricing?.total ?? 0)) throw new BadRequestException('Refund cannot exceed the booking total');
    }

    const refund = () =>
      this.payments.refund({
        paymentId: String(booking.paymentId),
        amount: dto.refundAmount!,
        reason: dto.reason ?? 'Cancelled by the business',
        organizationId: t.organizationId,
        bookingId: id,
        actor: user,
      });

    if (refundOnly) {
      await refund();
    } else {
      const res = await this.bookings.updateOne(
        { _id: booking._id, status: booking.status },
        { status: 'cancelled', cancelledAt: new Date(), cancelReason: dto.reason ?? 'cancelled_by_business' },
      );
      if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');
      if (dto.refundAmount) {
        try {
          await refund();
        } catch (err) {
          await this.bookings.updateOne({ _id: booking._id, status: 'cancelled' }, { status: booking.status, cancelledAt: null, cancelReason: null });
          throw err;
        }
      }
      await this.availability.deleteBookingLocks(booking._id);
      await this.notifications.notify({
        userId: String(booking.customerId),
        kind: 'booking',
        title: `Booking ${booking.reference} cancelled`,
        body: `${dto.reason ? `${dto.reason}. ` : ''}${dto.refundAmount ? `A refund of $${(dto.refundAmount / 100).toFixed(2)} is on its way.` : ''}`.trim() || 'Your booking was cancelled by the rental business.',
        link: `/account/rentals/${booking.reference}`,
        email: true,
      });
    }

    await this.audit.log({
      actor: user,
      organizationId: t.organizationId,
      action: refundOnly ? 'booking.refund' : 'booking.cancel',
      entity: 'Booking',
      entityId: id,
      data: { reason: dto.reason, refundAmount: dto.refundAmount ?? 0, previousStatus: booking.status },
    });
    return this.get(t, id);
  }
}
