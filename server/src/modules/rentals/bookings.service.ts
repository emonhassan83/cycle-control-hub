import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Connection, type Model } from 'mongoose';
import type { AuthUser } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { paginate, type Lean } from '../../common/pagination.js';
import { found } from '../../common/tenant.js';
import { ReferenceService } from '../../database/database.module.js';
import { M } from '../../database/models.js';
import type { Booking, Payment, User } from '../../database/models.js';
import { CronRegistry, NotificationsService, PaymentHooks, type PaymentRecord } from '../core/core.module.js';
import { PaymentsService } from '../payments/payments.service.js';
import { RentalAvailability } from './availability.service.js';
import { addDays, ageOn, eachDay, formatDay, parseDay } from './pricing.js';
import type { BookingQueryDto, CreateBookingDto } from './rentals.dto.js';
import { effectiveMinAge, pickupTimesOf, RentalsService, todayDay } from './rentals.service.js';

/** Unpaid bookings (and their day locks) are held this long; matches the Stripe Checkout expiry floor. */
export const HOLD_MINUTES = 30;
/**
 * Customers get a full refund when they cancel at least this long before the pickup time.
 * Later cancellations are not refunded (staff can still issue a goodwill refund).
 */
export const FREE_CANCELLATION_HOURS = 48;
export const AGREEMENT_VERSION = '2026-11';

const BOOKING_MODEL_FIELDS = 'make model year slug category media';
const BOOKING_BRANCH_FIELDS = 'name slug city state address phone hours timezone';
const SETTLED = ['confirmed', 'checked_out', 'returned', 'completed'];

type BookingDoc = Lean<Booking>;

/** Pickup moment in UTC. Branch timezones are not applied in v1 (a few hours either way on a 48 h window). */
export const pickupAt = (b: { start: Date; pickupTime?: string | null }) => new Date(`${formatDay(b.start)}T${b.pickupTime ?? '09:00'}:00.000Z`);

export const bookingDays = (b: { start: Date; end: Date }) => eachDay(formatDay(b.start), formatDay(b.end));

/** Customer bookings, payment settlement hooks and daily sweeps. */
@Injectable()
export class BookingsService implements OnModuleInit {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    @InjectModel(M.User) private readonly users: Model<User>,
    @InjectModel(M.Payment) private readonly paymentDocs: Model<Payment>,
    private readonly availability: RentalAvailability,
    private readonly rentals: RentalsService,
    private readonly references: ReferenceService,
    private readonly payments: PaymentsService,
    private readonly hooks: PaymentHooks,
    private readonly cron: CronRegistry,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.hooks.register('booking', {
      succeeded: (payment, session) => this.onPaymentSucceeded(payment, session),
      expired: (payment, session) => this.onPaymentExpired(payment, session),
      refunded: (payment, refund, session) => this.onPaymentRefunded(payment, refund, session),
    });
    this.cron.register('rentals.expire-holds', () => this.expireHolds());
    this.cron.register('rentals.pickup-reminders', () => this.sendPickupReminders());
  }

  /* ------------------------------------------------------------- booking */

  async create(user: AuthUser, dto: CreateBookingDto, ip?: string) {
    const days = this.rentals.assertRange(dto.start, dto.end, { bookable: true });
    const offer = await this.rentals.resolveOffer(dto.rateId);
    const { rate, branch, model } = offer;

    const profile = await this.users.findById(user.id).select('dateOfBirth').lean();
    if (!profile?.dateOfBirth) throw new BadRequestException('Add your date of birth to your profile before booking');
    const minAge = effectiveMinAge(rate, branch);
    if (ageOn(profile.dateOfBirth, parseDay(dto.start)) < minAge) throw new BadRequestException(`You must be at least ${minAge} to rent this motorcycle`);
    if (!pickupTimesOf(branch).includes(dto.pickupTime)) throw new BadRequestException('Choose one of the branch pickup times');

    const { quote, addOns } = await this.rentals.price(offer, { start: dto.start, end: dto.end, insurance: dto.insurance, addOnCodes: dto.addOnCodes });

    // Units with live locks in the range are skipped up front; units whose only conflicts are
    // expired holds stay candidates and are cleaned up by withLockRetry.
    const fleet = await this.availability.fleet(rate.branchId, rate.modelId);
    const busy = await this.availability.lockedUnitIds(
      fleet.map((u) => u._id),
      days,
    );
    const candidates = fleet.filter((u) => !busy.has(String(u._id)));
    if (candidates.length === 0) throw new ConflictException('No motorcycles available for those dates');

    const bookingId = new Types.ObjectId();
    const reference = await this.references.next('booking');
    const holdExpiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000);
    const base = {
      _id: bookingId,
      reference,
      organizationId: rate.organizationId,
      branchId: rate.branchId,
      customerId: oid(user.id),
      modelId: rate.modelId,
      rateId: rate._id,
      start: parseDay(dto.start),
      end: parseDay(dto.end),
      pickupTime: dto.pickupTime,
      status: 'pending_payment' as const,
      insurance: dto.insurance,
      addOns,
      pricing: {
        days: quote.days,
        rentalSubtotal: quote.rentalSubtotal,
        insuranceTotal: quote.insuranceTotal,
        addOnsTotal: quote.addOnsTotal,
        tax: quote.tax,
        total: quote.total,
        mileageLimit: quote.mileageLimit,
        overagePerMile: quote.overagePerMile,
      },
      deposit: quote.deposit,
      holdExpiresAt,
      agreement: { version: AGREEMENT_VERSION, acceptedAt: new Date(), ip },
    };

    let allocated = false;
    for (const unit of candidates) {
      allocated = await this.availability.withLockRetry(unit._id, days, () =>
        this.conn.transaction(async (session) => {
          await this.bookings.create([{ ...base, unitId: unit._id }], { session });
          await this.availability.insertLocks({ unitId: unit._id, bookingId, organizationId: rate.organizationId, days, expiresAt: holdExpiresAt }, session);
        }),
      );
      if (allocated) break;
    }
    if (!allocated) throw new ConflictException('No motorcycles available for those dates');

    const title = `${model.year} ${model.make} ${model.model}`;
    let checkout;
    try {
      checkout = await this.payments.createCheckout({
        purpose: 'booking',
        customer: user,
        lines: quote.lines
          .filter((l) => l.amount > 0)
          .map((l) => ({ name: l.code === 'weekly' || l.code === 'daily' ? `${title} — ${l.label}` : l.label, description: l.detail, unitAmount: l.amount, quantity: 1 })),
        payouts: [{ organizationId: String(rate.organizationId), gross: quote.total }],
        bookingId: String(bookingId),
        successPath: '/rentals/book/success?payment={PAYMENT_ID}',
        cancelPath: `/rentals/${model.slug}`,
        expiresInMinutes: HOLD_MINUTES,
        saveCardForDeposit: true,
        idempotencyKey: `booking:${String(bookingId)}`,
      });
    } catch (err) {
      await this.availability.deleteBookingLocks(bookingId);
      await this.bookings.updateOne({ _id: bookingId }, { status: 'cancelled', cancelledAt: new Date(), cancelReason: 'checkout_failed' });
      throw err;
    }

    // The webhook may already have set paymentId; never overwrite it.
    await this.bookings.updateOne({ _id: bookingId, paymentId: null }, { paymentId: checkout.paymentId });
    const booking = await this.bookings.findById(bookingId).lean();
    return { booking, checkoutUrl: checkout.checkoutUrl, paymentId: checkout.paymentId };
  }

  listMine(user: AuthUser, q: BookingQueryDto) {
    const filter: Record<string, unknown> = { customerId: oid(user.id) };
    if (q.status) filter.status = q.status;
    return paginate(this.bookings, filter, q, {
      sortable: ['start', 'createdAt'],
      defaultSort: { start: -1 },
      searchFields: ['reference'],
      populate: [
        { path: 'modelId', select: BOOKING_MODEL_FIELDS },
        { path: 'branchId', select: BOOKING_BRANCH_FIELDS },
      ],
    });
  }

  async getMine(user: AuthUser, id: string) {
    return found(
      await this.bookings
        .findOne({ _id: id, customerId: oid(user.id) })
        .populate('modelId', BOOKING_MODEL_FIELDS)
        .populate('branchId', BOOKING_BRANCH_FIELDS)
        .populate('unitId', 'plate color')
        .lean(),
      'Booking',
    );
  }

  async cancelMine(user: AuthUser, id: string) {
    const booking = found(await this.bookings.findOne({ _id: id, customerId: oid(user.id) }).lean(), 'Booking');
    const cancelled = { status: 'cancelled', cancelledAt: new Date(), cancelReason: 'customer' };

    if (booking.status === 'pending_payment') {
      const res = await this.bookings.updateOne({ _id: booking._id, status: 'pending_payment' }, cancelled);
      if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');
      await this.availability.deleteBookingLocks(booking._id);
      return this.getMine(user, id);
    }

    if (booking.status !== 'confirmed') throw new ConflictException('This booking can no longer be cancelled');

    const refundable = Date.now() <= pickupAt(booking).getTime() - FREE_CANCELLATION_HOURS * 3_600_000;
    // Flip the status first so two concurrent cancels cannot both refund.
    const res = await this.bookings.updateOne({ _id: booking._id, status: 'confirmed' }, cancelled);
    if (res.modifiedCount === 0) throw new ConflictException('This booking just changed; refresh and try again');

    const amount = booking.pricing?.total ?? 0;
    if (refundable && booking.paymentId && amount > 0) {
      try {
        await this.payments.refund({
          paymentId: String(booking.paymentId),
          amount,
          reason: 'Cancelled by customer',
          organizationId: String(booking.organizationId),
          bookingId: String(booking._id),
          actor: user,
        });
      } catch (err) {
        // Locks are untouched until now, so restoring the status fully undoes the cancel.
        await this.bookings.updateOne({ _id: booking._id, status: 'cancelled' }, { status: 'confirmed', cancelledAt: null, cancelReason: null });
        throw err;
      }
    }
    await this.availability.deleteBookingLocks(booking._id);
    await this.notifications.notifyOrganization(String(booking.organizationId), ['owner', 'staff'], {
      kind: 'booking',
      title: `Booking ${booking.reference} cancelled`,
      body: refundable ? 'The customer cancelled and was refunded in full.' : `The customer cancelled less than ${FREE_CANCELLATION_HOURS} hours before pickup (no refund).`,
      link: `/staff/bookings/${booking.reference}`,
    });
    return this.getMine(user, id);
  }

  /* ------------------------------------------------------- payment hooks */

  private async onPaymentSucceeded(payment: PaymentRecord, session: ClientSession) {
    if (!payment.bookingId) return;
    const booking = await this.bookings.findById(payment.bookingId).session(session).lean();
    if (!booking || SETTLED.includes(booking.status)) return; // idempotent: Stripe retries

    if (booking.status === 'cancelled') {
      // Paid after the hold was cancelled (customer, staff or failed checkout): someone must refund.
      await this.bookings.updateOne({ _id: booking._id }, { paymentId: payment._id }, { session });
      await this.notifyRefundNeeded(booking, 'Payment arrived for a booking that was already cancelled.');
      return;
    }

    // pending_payment, or expired when the payment landed after the hold ran out.
    const unitId = await this.confirmLocks(booking, session);
    if (!unitId) {
      await this.bookings.updateOne(
        { _id: booking._id },
        { status: 'cancelled', cancelledAt: new Date(), cancelReason: 'unit_unavailable_after_payment', paymentId: payment._id },
        { session },
      );
      await this.notifyRefundNeeded(booking, 'The hold expired before payment and no motorcycle of this model is free for those dates.');
      await this.notifications.notify({
        userId: String(booking.customerId),
        kind: 'booking',
        title: `We couldn't confirm booking ${booking.reference}`,
        body: 'Your payment arrived after the reservation expired and the motorcycle is no longer available. You will be refunded in full.',
        link: `/account/rentals/${booking.reference}`,
        email: true,
        dedupeKey: `booking-unavailable:${String(booking._id)}`,
      });
      return;
    }

    await this.bookings.updateOne({ _id: booking._id }, { status: 'confirmed', paymentId: payment._id, unitId, holdExpiresAt: null }, { session });
    await this.notifications.notify({
      userId: String(booking.customerId),
      kind: 'booking',
      title: `Booking ${booking.reference} confirmed`,
      body: `Pickup on ${formatDay(booking.start)} at ${booking.pickupTime}. Bring your motorcycle licence; a ${usd(booking.deposit ?? 0)} deposit hold is placed at pickup.`,
      link: `/account/rentals/${booking.reference}`,
      email: true,
      dedupeKey: `booking-confirmed:${String(booking._id)}`,
    });
  }

  /**
   * Makes the booking's day locks permanent. If some expired before the payment arrived, re-lock
   * the same unit or another free unit of the same model and branch. Conflicts are checked before
   * inserting because a duplicate-key error would abort the webhook's whole transaction.
   */
  private async confirmLocks(booking: BookingDoc, session: ClientSession): Promise<Types.ObjectId | null> {
    const days = bookingDays(booking);
    const res = await this.availability.makePermanent(booking._id, session);
    if (res === days.length) return booking.unitId;

    await this.availability.deleteBookingLocks(booking._id, session);
    const fleet = await this.availability.fleet(booking.branchId, booking.modelId, session);
    const ordered = [...fleet.filter((u) => u._id.equals(booking.unitId)), ...fleet.filter((u) => !u._id.equals(booking.unitId))];
    for (const unit of ordered) {
      await this.availability.purgeExpired(unit._id, days, session);
      if ((await this.availability.lockedUnitIds([unit._id], days, session)).size > 0) continue;
      await this.availability.insertLocks({ unitId: unit._id, bookingId: booking._id, organizationId: booking.organizationId, days, expiresAt: null }, session);
      return unit._id;
    }
    return null;
  }

  private async onPaymentExpired(payment: PaymentRecord, session: ClientSession) {
    if (!payment.bookingId) return;
    const res = await this.bookings.updateOne({ _id: payment.bookingId, status: 'pending_payment' }, { status: 'expired' }, { session });
    if (res.modifiedCount > 0) await this.availability.deleteBookingLocks(payment.bookingId as Types.ObjectId, session);
  }

  /**
   * A full refund cancels a booking that has not started. Bikes already handed over are left to
   * staff (the unit is physically out), so only pending_payment/confirmed bookings are cancelled.
   */
  private async onPaymentRefunded(payment: PaymentRecord, refund: { amount: number; bookingId?: string }, session: ClientSession) {
    const bookingId = refund.bookingId ?? payment.bookingId;
    if (!bookingId) return;
    const record = await this.paymentDocs.findById(payment._id).select('amount refundedAmount status').session(session).lean();
    const fullyRefunded =
      payment.status === 'refunded' || record?.status === 'refunded' || (!!record && record.refundedAmount >= record.amount) || refund.amount >= payment.amount;
    if (!fullyRefunded) return;
    const res = await this.bookings.updateOne(
      { _id: bookingId, status: { $in: ['pending_payment', 'confirmed'] } },
      { status: 'cancelled', cancelledAt: new Date(), cancelReason: 'refunded' },
      { session },
    );
    if (res.modifiedCount > 0) await this.availability.deleteBookingLocks(bookingId as string, session);
  }

  private notifyRefundNeeded(booking: BookingDoc, why: string) {
    return this.notifications.notifyOrganization(String(booking.organizationId), ['owner'], {
      kind: 'booking',
      title: `Refund needed for booking ${booking.reference}`,
      body: `${why} Refund ${usd(booking.pricing?.total ?? 0)} to the customer from the booking page.`,
      link: `/staff/bookings/${booking.reference}`,
      email: true,
      dedupeKey: `booking-refund-needed:${String(booking._id)}`,
    });
  }

  /* ---------------------------------------------------------------- cron */

  /** Backstop for missed `checkout.session.expired` webhooks. */
  async expireHolds(): Promise<number> {
    const stale = await this.bookings.find({ status: 'pending_payment', holdExpiresAt: { $lt: new Date() } }).select('_id').lean();
    let count = 0;
    for (const b of stale) {
      const res = await this.bookings.updateOne({ _id: b._id, status: 'pending_payment' }, { status: 'expired' });
      if (res.modifiedCount === 0) continue;
      await this.availability.deleteBookingLocks(b._id);
      count++;
    }
    return count;
  }

  async sendPickupReminders(): Promise<number> {
    const tomorrow = parseDay(addDays(todayDay(), 1));
    const due = await this.bookings
      .find({ status: 'confirmed', start: tomorrow })
      .populate<{ branchId: { name: string; address: string } }>('branchId', 'name address')
      .populate<{ modelId: { make: string; model: string } }>('modelId', 'make model')
      .lean();
    for (const b of due) {
      await this.notifications.notify({
        userId: String(b.customerId),
        kind: 'booking',
        title: `Pickup tomorrow: ${b.reference}`,
        body: `Your ${b.modelId?.make ?? ''} ${b.modelId?.model ?? ''} is ready at ${b.branchId?.name ?? 'the branch'} (${b.branchId?.address ?? ''}) at ${b.pickupTime}. Bring your motorcycle licence and the card you paid with.`,
        link: `/account/rentals/${b.reference}`,
        email: true,
        dedupeKey: `booking-reminder:${String(b._id)}`,
      });
    }
    return due.length;
  }
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
