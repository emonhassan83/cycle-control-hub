import { Schema, type InferSchemaType } from 'mongoose';
import { assetSchema, baseOptions, CONDITIONS, INSURANCE_TIERS, ref } from './common.js';

/* ------------------------------------------------------------ Inventory */

export const UNIT_STATUSES = ['available', 'rented', 'reserved', 'maintenance', 'for_sale', 'sold', 'retired'] as const;

/** A physical motorcycle owned by an organization. */
export const InventoryUnitSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    modelId: ref('VehicleModel'),
    vin: { type: String, required: true, uppercase: true, trim: true },
    plate: { type: String, default: '' },
    purpose: { type: String, enum: ['rental', 'sale', 'both'], required: true },
    condition: { type: String, enum: CONDITIONS, required: true },
    status: { type: String, enum: UNIT_STATUSES, default: 'available' },
    mileage: { type: Number, default: 0, min: 0 },
    nextServiceAtMi: { type: Number, default: 0 },
    color: { type: String, default: '' },
    photos: { type: [assetSchema], default: [] },
    notes: { type: String, default: '' },
  },
  baseOptions,
);
InventoryUnitSchema.index({ vin: 1 }, { unique: true });
InventoryUnitSchema.index({ organizationId: 1, branchId: 1, status: 1 });
InventoryUnitSchema.index({ modelId: 1, branchId: 1, purpose: 1 });
export type InventoryUnit = InferSchemaType<typeof InventoryUnitSchema>;

/** Sale listing for a unit (marketplace). */
export const ListingSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    unitId: ref('InventoryUnit'),
    modelId: ref('VehicleModel'),
    slug: { type: String, required: true, lowercase: true },
    condition: { type: String, enum: CONDITIONS, required: true },
    price: { type: Number, required: true, min: 0 },
    msrp: { type: Number, default: null },
    mileage: { type: Number, default: 0 },
    color: { type: String, default: '' },
    vinLast6: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'active', 'reserved', 'sold'], default: 'draft' },
    features: { type: [String], default: [] },
    description: { type: String, default: '' },
    media: { type: String, default: null },
    photos: { type: [assetSchema], default: [] },
    listedAt: { type: Date, default: null },
    soldAt: { type: Date, default: null },
  },
  baseOptions,
);
ListingSchema.index({ slug: 1 }, { unique: true });
ListingSchema.index({ unitId: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['draft', 'active', 'reserved'] } } });
ListingSchema.index({ organizationId: 1, status: 1 });
ListingSchema.index({ status: 1, condition: 1, price: 1 });
export type Listing = InferSchemaType<typeof ListingSchema>;

/* -------------------------------------------------------------- Rentals */

/** Rental rate for a model at a branch. Money in cents. */
export const RentalRateSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    modelId: ref('VehicleModel'),
    dailyRate: { type: Number, required: true, min: 0 },
    weeklyRate: { type: Number, required: true, min: 0 },
    deposit: { type: Number, required: true, min: 0 },
    mileageLimitPerDay: { type: Number, default: 250 },
    overagePerMile: { type: Number, default: 35 },
    minAge: { type: Number, default: 21 },
    /** Optional seasonal multipliers, e.g. summer peak 1.2. */
    seasonal: [{ _id: false, from: String, to: String, multiplier: Number }],
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
RentalRateSchema.index({ branchId: 1, modelId: 1 }, { unique: true });
RentalRateSchema.index({ organizationId: 1, active: 1 });
export type RentalRate = InferSchemaType<typeof RentalRateSchema>;

/** Add-ons and insurance tiers priced per organization. */
export const RentalExtraSchema = new Schema(
  {
    organizationId: ref('Organization'),
    kind: { type: String, enum: ['addon', 'insurance'], required: true },
    code: { type: String, required: true },
    tier: { type: String, enum: INSURANCE_TIERS, default: null },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    pricePerDay: { type: Number, required: true, min: 0 },
    deductible: { type: Number, default: null },
    coverage: { type: [String], default: [] },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
RentalExtraSchema.index({ organizationId: 1, kind: 1, code: 1 }, { unique: true });
export type RentalExtra = InferSchemaType<typeof RentalExtraSchema>;

export const BOOKING_STATUSES = ['pending_payment', 'confirmed', 'checked_out', 'returned', 'completed', 'cancelled', 'expired'] as const;

const checklistItem = new Schema(
  { label: { type: String, required: true }, result: { type: String, enum: ['pass', 'attention', 'fail', 'pending'], default: 'pending' }, note: String },
  { _id: false },
);

const inspectionSchema = new Schema(
  {
    at: { type: Date, required: true },
    by: ref('User'),
    odometer: { type: Number, required: true, min: 0 },
    fuelPercent: { type: Number, min: 0, max: 100 },
    checklist: { type: [checklistItem], default: [] },
    photos: { type: [assetSchema], default: [] },
    notes: { type: String, default: '' },
  },
  { _id: false },
);

/** Rental booking. Days are locked through UnitDayLock (see §6 of docs/plan.md). */
export const BookingSchema = new Schema(
  {
    reference: { type: String, required: true },
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    customerId: ref('User'),
    modelId: ref('VehicleModel'),
    unitId: ref('InventoryUnit'),
    rateId: ref('RentalRate'),
    /** Calendar days (UTC dates, inclusive start, exclusive end). */
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    pickupTime: { type: String, default: '09:00' },
    returnTime: { type: String, default: '17:00' },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending_payment' },
    insurance: { type: String, enum: INSURANCE_TIERS, default: 'basic' },
    addOns: [{ _id: false, code: String, name: String, pricePerDay: Number }],
    pricing: {
      days: Number,
      rentalSubtotal: Number,
      insuranceTotal: Number,
      addOnsTotal: Number,
      tax: Number,
      total: Number,
      mileageLimit: Number,
      overagePerMile: Number,
    },
    deposit: { type: Number, default: 0 },
    depositStatus: { type: String, enum: ['none', 'held', 'captured', 'released', 'failed'], default: 'none' },
    depositPaymentIntentId: { type: String, default: null },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', default: null },
    /** Unpaid bookings expire; their day locks carry the same expiry (TTL). */
    holdExpiresAt: { type: Date, default: null },
    agreement: { version: String, acceptedAt: Date, ip: String },
    licenseVerified: { type: Boolean, default: false },
    checkout: { type: inspectionSchema, default: null },
    return: {
      type: new Schema(
        {
          inspection: { type: inspectionSchema, required: true },
          milesDriven: Number,
          extraMiles: Number,
          overageCharge: Number,
          damageCharge: Number,
          damageNotes: String,
        },
        { _id: false },
      ),
      default: null,
    },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: null },
    notes: { type: String, default: '' },
  },
  baseOptions,
);
BookingSchema.index({ reference: 1 }, { unique: true });
BookingSchema.index({ organizationId: 1, branchId: 1, start: 1 });
BookingSchema.index({ organizationId: 1, status: 1 });
BookingSchema.index({ customerId: 1, start: -1 });
BookingSchema.index({ unitId: 1, start: 1 });
BookingSchema.index({ status: 1, holdExpiresAt: 1 });
export type Booking = InferSchemaType<typeof BookingSchema>;

/**
 * Double-booking guard: one document per unit per booked day, unique on (unitId, day).
 * Locks of unpaid bookings carry `expiresAt` and are removed by the TTL monitor.
 */
export const UnitDayLockSchema = new Schema(
  {
    unitId: ref('InventoryUnit'),
    day: { type: String, required: true }, // YYYY-MM-DD (UTC)
    bookingId: ref('Booking'),
    organizationId: ref('Organization'),
    expiresAt: { type: Date, default: null },
  },
  { versionKey: false },
);
UnitDayLockSchema.index({ unitId: 1, day: 1 }, { unique: true });
UnitDayLockSchema.index({ bookingId: 1 });
UnitDayLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { expiresAt: { $type: 'date' } } });
export type UnitDayLock = InferSchemaType<typeof UnitDayLockSchema>;
