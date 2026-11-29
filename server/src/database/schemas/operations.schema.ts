import { Schema, type InferSchemaType } from 'mongoose';
import { assetSchema, baseOptions, ref } from './common.js';

/* ----------------------------------------------------------- Maintenance */

export const ServiceOfferingSchema = new Schema(
  {
    organizationId: ref('Organization'),
    name: { type: String, required: true },
    description: { type: String, default: '' },
    durationHours: { type: Number, default: 1, min: 0 },
    priceFrom: { type: Number, required: true, min: 0 },
    interval: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
ServiceOfferingSchema.index({ organizationId: 1, active: 1 });
export type ServiceOffering = InferSchemaType<typeof ServiceOfferingSchema>;

export const WORK_ORDER_STATUSES = [
  'requested',
  'scheduled',
  'inspecting',
  'awaiting_parts',
  'in_progress',
  'quality_check',
  'ready',
  'completed',
  'cancelled',
] as const;

/** Service job for a customer bike (garage vehicle) or a fleet unit. Money in cents. */
export const WorkOrderSchema = new Schema(
  {
    number: { type: String, required: true },
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    /** Customer job: customerId (+ garageVehicleId). Fleet job: unitId, no customer. */
    customerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    garageVehicleId: { type: Schema.Types.ObjectId, ref: 'GarageVehicle', default: null },
    unitId: { type: Schema.Types.ObjectId, ref: 'InventoryUnit', default: null },
    vehicle: { type: String, required: true },
    mileage: { type: Number, default: 0 },
    serviceIds: [{ type: Schema.Types.ObjectId, ref: 'ServiceOffering' }],
    complaint: { type: String, default: '' },
    status: { type: String, enum: WORK_ORDER_STATUSES, default: 'requested' },
    priority: { type: String, enum: ['low', 'normal', 'high'], default: 'normal' },
    mechanicId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scheduledFor: { type: Date, default: null },
    partsUsed: [
      {
        _id: false,
        productId: ref('Product'),
        name: String,
        quantity: { type: Number, min: 1 },
        unitCost: Number,
        unitPrice: Number,
      },
    ],
    laborHours: { type: Number, default: 0, min: 0 },
    laborRate: { type: Number, default: 0, min: 0 },
    notes: [{ _id: false, authorId: ref('User'), author: String, at: Date, text: String }],
    checklist: [
      { _id: false, label: String, result: { type: String, enum: ['pass', 'attention', 'fail', 'pending'], default: 'pending' } },
    ],
    photos: { type: [assetSchema], default: [] },
    estimate: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', default: null },
    paymentStatus: { type: String, enum: ['unpaid', 'pending', 'paid', 'refunded', 'not_billable'], default: 'unpaid' },
    completedAt: { type: Date, default: null },
    statusHistory: [{ _id: false, status: String, at: Date, by: { type: Schema.Types.ObjectId, ref: 'User' } }],
  },
  baseOptions,
);
WorkOrderSchema.index({ number: 1 }, { unique: true });
WorkOrderSchema.index({ organizationId: 1, branchId: 1, status: 1 });
WorkOrderSchema.index({ organizationId: 1, mechanicId: 1, status: 1 });
WorkOrderSchema.index({ customerId: 1, createdAt: -1 });
WorkOrderSchema.index({ unitId: 1, createdAt: -1 });
export type WorkOrder = InferSchemaType<typeof WorkOrderSchema>;

/* --------------------------------------------------------------- Billing */

/** Customer membership and business SaaS plans (Stripe Billing prices). Money in cents. */
export const PlanSchema = new Schema(
  {
    code: { type: String, required: true },
    audience: { type: String, enum: ['customer', 'business'], required: true },
    name: { type: String, required: true },
    tagline: { type: String, default: '' },
    priceMonthly: { type: Number, required: true, min: 0 },
    priceYearly: { type: Number, required: true, min: 0 },
    features: { type: [String], default: [] },
    highlighted: { type: Boolean, default: false },
    /** Business plans can lower the commission (basis points). */
    commissionBps: { type: Number, default: null },
    /** Customer plans: rental discount in basis points. */
    rentalDiscountBps: { type: Number, default: 0 },
    stripePriceMonthly: { type: String, default: null },
    stripePriceYearly: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
PlanSchema.index({ code: 1 }, { unique: true });
export type Plan = InferSchemaType<typeof PlanSchema>;

export const SubscriptionSchema = new Schema(
  {
    planCode: { type: String, required: true },
    audience: { type: String, enum: ['customer', 'business'], required: true },
    userId: ref('User', false),
    organizationId: ref('Organization', false),
    interval: { type: String, enum: ['month', 'year'], default: 'month' },
    status: {
      type: String,
      enum: ['incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid'],
      default: 'incomplete',
    },
    stripeSubscriptionId: { type: String, default: null },
    stripeCustomerId: { type: String, default: null },
    currentPeriodEnd: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },
  baseOptions,
);
// Partial, not sparse: the field defaults to null, and sparse indexes still index nulls.
SubscriptionSchema.index({ stripeSubscriptionId: 1 }, { unique: true, partialFilterExpression: { stripeSubscriptionId: { $type: 'string' } } });
SubscriptionSchema.index({ userId: 1, status: 1 });
SubscriptionSchema.index({ organizationId: 1, status: 1 });
export type Subscription = InferSchemaType<typeof SubscriptionSchema>;

/* ------------------------------------------------------------ Engagement */

export const ReviewSchema = new Schema(
  {
    targetType: { type: String, enum: ['product', 'model', 'branch', 'experience'], required: true },
    targetId: { type: String, required: true },
    organizationId: ref('Organization', false),
    userId: ref('User'),
    author: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: '', maxlength: 120 },
    body: { type: String, default: '', maxlength: 4000 },
    ride: { type: String, default: null },
    verified: { type: Boolean, default: false },
    status: { type: String, enum: ['published', 'hidden', 'flagged'], default: 'published' },
    response: { text: String, at: Date },
  },
  baseOptions,
);
ReviewSchema.index({ targetType: 1, targetId: 1, status: 1, createdAt: -1 });
ReviewSchema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
ReviewSchema.index({ status: 1, createdAt: -1 });
export type Review = InferSchemaType<typeof ReviewSchema>;

export const WishlistItemSchema = new Schema(
  {
    userId: ref('User'),
    kind: { type: String, enum: ['product', 'listing', 'model'], required: true },
    refId: { type: String, required: true },
    /** Price-drop alert: notify when the price falls below this (cents). */
    alertBelow: { type: Number, default: null },
    lastNotifiedPrice: { type: Number, default: null },
  },
  baseOptions,
);
WishlistItemSchema.index({ userId: 1, kind: 1, refId: 1 }, { unique: true });
WishlistItemSchema.index({ kind: 1, refId: 1, alertBelow: 1 });
export type WishlistItem = InferSchemaType<typeof WishlistItemSchema>;

/** A customer's own motorcycle ("My Garage"), used for fitment and service history. */
export const GarageVehicleSchema = new Schema(
  {
    customerId: ref('User'),
    nickname: { type: String, default: '' },
    makeSlug: { type: String, required: true, lowercase: true },
    make: { type: String, required: true },
    model: { type: String, required: true },
    year: { type: Number, required: true },
    vin: { type: String, default: null },
    mileage: { type: Number, default: 0 },
    lastServiceAt: { type: Date, default: null },
    nextServiceDueMi: { type: Number, default: null },
    isPrimary: { type: Boolean, default: false },
  },
  baseOptions,
);
GarageVehicleSchema.index({ customerId: 1 });
export type GarageVehicle = InferSchemaType<typeof GarageVehicleSchema>;

export const NotificationSchema = new Schema(
  {
    userId: ref('User'),
    organizationId: ref('Organization', false),
    kind: { type: String, enum: ['booking', 'order', 'service', 'stock', 'billing', 'system'], required: true },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    link: { type: String, default: null },
    readAt: { type: Date, default: null },
    emailedAt: { type: Date, default: null },
    /** De-duplicates reminders (e.g. `booking-reminder:<id>`). */
    dedupeKey: { type: String, default: null },
  },
  baseOptions,
);
NotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
NotificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
export type Notification = InferSchemaType<typeof NotificationSchema>;

/* ---------------------------------------------------------------- System */

/** Stripe webhook idempotency: one document per Stripe `event.id`. */
export const WebhookEventSchema = new Schema(
  {
    provider: { type: String, default: 'stripe' },
    eventId: { type: String, required: true },
    type: { type: String, required: true },
    status: { type: String, enum: ['processing', 'processed', 'failed', 'ignored'], default: 'processing' },
    attempts: { type: Number, default: 1 },
    error: { type: String, default: null },
    processedAt: { type: Date, default: null },
  },
  baseOptions,
);
WebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
WebhookEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
export type WebhookEvent = InferSchemaType<typeof WebhookEventSchema>;

/** Atomic sequences for human-readable references (CH-R-1001, CH-O-1001, WO-1001 …). */
export const CounterSchema = new Schema({ _id: { type: String }, seq: { type: Number, default: 1000 } }, { versionKey: false });
export type Counter = InferSchemaType<typeof CounterSchema>;
