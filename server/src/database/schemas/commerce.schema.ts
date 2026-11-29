import { Schema, type InferSchemaType } from 'mongoose';
import { addressSchema, assetSchema, baseOptions, ref } from './common.js';

/* ------------------------------------------------------------- Products */

const fitmentSchema = new Schema(
  {
    makeSlug: { type: String, required: true, lowercase: true },
    model: { type: String, required: true },
    yearFrom: { type: Number, required: true },
    yearTo: { type: Number, required: true },
  },
  { _id: false },
);

/** Part, gear or accessory sold by an organization. Money in cents. */
export const ProductSchema = new Schema(
  {
    organizationId: ref('Organization'),
    sku: { type: String, required: true, uppercase: true, trim: true },
    slug: { type: String, required: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    brandId: ref('Brand'),
    categoryId: ref('Category'),
    origin: { type: String, enum: ['oem', 'aftermarket'], default: 'aftermarket' },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null },
    cost: { type: Number, default: null },
    description: { type: String, default: '' },
    specs: { type: Map, of: String, default: {} },
    badges: { type: [String], enum: ['new', 'deal', 'best_seller', 'exclusive'], default: [] },
    /** `universal` products fit every motorcycle; otherwise `fitment` lists year ranges. */
    universal: { type: Boolean, default: false },
    fitment: { type: [fitmentSchema], default: [] },
    media: { type: String, default: null },
    photos: { type: [assetSchema], default: [] },
    weightGrams: { type: Number, default: null },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active' },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  baseOptions,
);
ProductSchema.index({ slug: 1 }, { unique: true });
ProductSchema.index({ organizationId: 1, sku: 1 }, { unique: true });
ProductSchema.index({ status: 1, categoryId: 1, price: 1 });
ProductSchema.index({ brandId: 1 });
ProductSchema.index({ 'fitment.makeSlug': 1, 'fitment.model': 1, 'fitment.yearFrom': 1, 'fitment.yearTo': 1 });
ProductSchema.index({ name: 'text', description: 'text', sku: 'text' });
export type Product = InferSchemaType<typeof ProductSchema>;

/**
 * Per-branch stock. Reservation is a conditional atomic update
 * (`onHand - reserved >= qty`), so concurrent checkouts can't oversell (fixes legacy D3).
 */
export const StockLevelSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    productId: ref('Product'),
    onHand: { type: Number, default: 0, min: 0 },
    reserved: { type: Number, default: 0, min: 0 },
    reorderPoint: { type: Number, default: 0, min: 0 },
    bin: { type: String, default: '' },
  },
  baseOptions,
);
StockLevelSchema.index({ productId: 1, branchId: 1 }, { unique: true });
StockLevelSchema.index({ organizationId: 1, branchId: 1 });
export type StockLevel = InferSchemaType<typeof StockLevelSchema>;

export const StockMovementSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    productId: ref('Product'),
    type: {
      type: String,
      enum: ['adjustment', 'receipt', 'sale', 'reservation', 'release', 'work_order', 'transfer_in', 'transfer_out', 'return'],
      required: true,
    },
    quantity: { type: Number, required: true },
    reason: { type: String, default: '' },
    refType: { type: String, default: null },
    refId: { type: String, default: null },
    actorId: ref('User', false),
  },
  { ...baseOptions, timestamps: { createdAt: true, updatedAt: false } },
);
StockMovementSchema.index({ organizationId: 1, productId: 1, createdAt: -1 });
export type StockMovement = InferSchemaType<typeof StockMovementSchema>;

export const SupplierSchema = new Schema(
  {
    organizationId: ref('Organization'),
    name: { type: String, required: true },
    contact: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    leadTimeDays: { type: Number, default: 7 },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
SupplierSchema.index({ organizationId: 1, name: 1 });
export type Supplier = InferSchemaType<typeof SupplierSchema>;

export const PurchaseOrderSchema = new Schema(
  {
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    supplierId: ref('Supplier'),
    number: { type: String, required: true },
    status: { type: String, enum: ['draft', 'ordered', 'partially_received', 'received', 'cancelled'], default: 'draft' },
    lines: [
      {
        _id: false,
        productId: ref('Product'),
        name: String,
        quantity: { type: Number, required: true, min: 1 },
        received: { type: Number, default: 0 },
        unitCost: { type: Number, required: true, min: 0 },
      },
    ],
    total: { type: Number, default: 0 },
    expectedAt: { type: Date, default: null },
    orderedAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    createdBy: ref('User', false),
  },
  baseOptions,
);
PurchaseOrderSchema.index({ number: 1 }, { unique: true });
PurchaseOrderSchema.index({ organizationId: 1, status: 1 });
export type PurchaseOrder = InferSchemaType<typeof PurchaseOrderSchema>;

/* --------------------------------------------------------- Cart & orders */

/** Server-side cart (products only; rentals and services check out directly). */
export const CartSchema = new Schema(
  {
    userId: ref('User'),
    items: [
      {
        _id: false,
        productId: ref('Product'),
        branchId: ref('Branch'),
        quantity: { type: Number, required: true, min: 1, max: 99 },
      },
    ],
  },
  baseOptions,
);
CartSchema.index({ userId: 1 }, { unique: true });
export type Cart = InferSchemaType<typeof CartSchema>;

export const ORDER_STATUSES = [
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'ready_for_pickup',
  'delivered',
  'cancelled',
  'expired',
  'refunded',
  'partially_refunded',
] as const;

/**
 * One order per organization. A checkout spanning several organizations creates one
 * order each, all linked to a single Payment (separate charges and transfers).
 */
export const OrderSchema = new Schema(
  {
    number: { type: String, required: true },
    organizationId: ref('Organization'),
    branchId: ref('Branch'),
    customerId: ref('User'),
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', default: null },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending_payment' },
    fulfilment: { type: String, enum: ['ship', 'pickup'], default: 'ship' },
    items: [
      {
        _id: false,
        kind: { type: String, enum: ['product', 'motorcycle'], default: 'product' },
        productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
        listingId: { type: Schema.Types.ObjectId, ref: 'Listing', default: null },
        sku: String,
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        refundedQuantity: { type: Number, default: 0 },
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    total: { type: Number, required: true },
    refundedTotal: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon', default: null },
    /** Stripe refund ids already applied to refundedTotal (makes the refund hook idempotent). */
    refundIds: { type: [String], default: [] },
    shippingAddress: { type: addressSchema, default: null },
    tracking: { carrier: String, number: String },
    /** Stock is reserved at checkout until payment or expiry. */
    stockReserved: { type: Boolean, default: false },
    reservationExpiresAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    statusHistory: [{ _id: false, status: String, at: Date, by: { type: Schema.Types.ObjectId, ref: 'User' } }],
  },
  baseOptions,
);
OrderSchema.index({ number: 1 }, { unique: true });
OrderSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ paymentId: 1 });
OrderSchema.index({ status: 1, reservationExpiresAt: 1 });
export type Order = InferSchemaType<typeof OrderSchema>;

/** A customer payment through Stripe; may fund several orders or one booking / work order. */
export const PaymentSchema = new Schema(
  {
    customerId: ref('User'),
    purpose: { type: String, enum: ['order', 'booking', 'work_order', 'subscription'], required: true },
    orderIds: [{ type: Schema.Types.ObjectId, ref: 'Order' }],
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
    workOrderId: { type: Schema.Types.ObjectId, ref: 'WorkOrder', default: null },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'usd' },
    status: { type: String, enum: ['pending', 'succeeded', 'failed', 'expired', 'refunded', 'partially_refunded'], default: 'pending' },
    refundedAmount: { type: Number, default: 0 },
    /** Hosted Checkout URL and its expiry, so an idempotent retry can return the same session. */
    checkoutUrl: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    stripeCheckoutSessionId: { type: String, default: null },
    stripePaymentIntentId: { type: String, default: null },
    stripeChargeId: { type: String, default: null },
    /** Payout to each organization minus platform commission (Stripe Connect transfers). */
    transfers: [
      {
        _id: false,
        organizationId: ref('Organization'),
        gross: Number,
        fee: Number,
        net: Number,
        stripeTransferId: { type: String, default: null },
        status: { type: String, enum: ['pending', 'paid', 'failed', 'reversed', 'skipped'], default: 'pending' },
      },
    ],
    idempotencyKey: { type: String, required: true },
    paidAt: { type: Date, default: null },
  },
  baseOptions,
);
PaymentSchema.index({ idempotencyKey: 1 }, { unique: true });
// Partial, not sparse: the field defaults to null, and sparse indexes still index nulls.
PaymentSchema.index({ stripeCheckoutSessionId: 1 }, { unique: true, partialFilterExpression: { stripeCheckoutSessionId: { $type: 'string' } } });
PaymentSchema.index({ stripePaymentIntentId: 1 }, { sparse: true });
PaymentSchema.index({ customerId: 1, createdAt: -1 });
PaymentSchema.index({ 'transfers.organizationId': 1, createdAt: -1 });
export type Payment = InferSchemaType<typeof PaymentSchema>;

export const RefundSchema = new Schema(
  {
    paymentId: ref('Payment'),
    organizationId: ref('Organization', false),
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'succeeded', 'failed'], default: 'pending' },
    stripeRefundId: { type: String, default: null },
    requestedBy: ref('User', false),
  },
  baseOptions,
);
RefundSchema.index({ paymentId: 1 });
RefundSchema.index({ organizationId: 1, createdAt: -1 });
RefundSchema.index({ stripeRefundId: 1 }, { sparse: true });
export type Refund = InferSchemaType<typeof RefundSchema>;

/** Invoice snapshot, addressed to the customer's company when they have one (Q5). */
export const InvoiceSchema = new Schema(
  {
    number: { type: String, required: true },
    organizationId: ref('Organization', false),
    customerId: ref('User'),
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', default: null },
    source: { type: String, enum: ['order', 'booking', 'work_order', 'subscription'], required: true },
    sourceId: { type: String, required: true },
    billTo: {
      name: String,
      email: String,
      company: String,
      taxId: String,
      address: { type: addressSchema, default: null },
    },
    lines: [{ _id: false, description: String, quantity: Number, unitPrice: Number, total: Number }],
    subtotal: Number,
    tax: Number,
    total: Number,
    status: { type: String, enum: ['open', 'paid', 'void', 'refunded'], default: 'paid' },
    issuedAt: { type: Date, default: () => new Date() },
  },
  baseOptions,
);
InvoiceSchema.index({ number: 1 }, { unique: true });
InvoiceSchema.index({ customerId: 1, issuedAt: -1 });
InvoiceSchema.index({ organizationId: 1, issuedAt: -1 });
InvoiceSchema.index({ source: 1, sourceId: 1 });
export type Invoice = InferSchemaType<typeof InvoiceSchema>;

export const CouponSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    /** null = platform-wide coupon. */
    organizationId: ref('Organization', false),
    kind: { type: String, enum: ['percent', 'amount'], required: true },
    value: { type: Number, required: true, min: 0 },
    appliesTo: { type: String, enum: ['all', 'products', 'rentals', 'services'], default: 'all' },
    minSubtotal: { type: Number, default: 0 },
    maxRedemptions: { type: Number, default: null },
    redemptions: { type: Number, default: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  baseOptions,
);
CouponSchema.index({ code: 1, organizationId: 1 }, { unique: true });
export type Coupon = InferSchemaType<typeof CouponSchema>;
