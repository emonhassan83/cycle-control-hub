import type { Schema } from 'mongoose';
import * as catalog from './schemas/catalog.schema.js';
import * as commerce from './schemas/commerce.schema.js';
import * as fleet from './schemas/fleet.schema.js';
import * as identity from './schemas/identity.schema.js';
import * as ops from './schemas/operations.schema.js';

/**
 * Every model, registered once in DatabaseModule (global). Inject with
 * `@InjectModel(M.Booking) private bookings: Model<Booking>`.
 */
export const MODEL_SCHEMAS = {
  User: identity.UserSchema,
  RefreshToken: identity.RefreshTokenSchema,
  AuthToken: identity.AuthTokenSchema,
  Organization: identity.OrganizationSchema,
  Branch: identity.BranchSchema,
  Membership: identity.MembershipSchema,
  AuditLog: identity.AuditLogSchema,

  Make: catalog.MakeSchema,
  VehicleModel: catalog.VehicleModelSchema,
  Category: catalog.CategorySchema,
  Brand: catalog.BrandSchema,
  Experience: catalog.ExperienceSchema,

  InventoryUnit: fleet.InventoryUnitSchema,
  Listing: fleet.ListingSchema,
  RentalRate: fleet.RentalRateSchema,
  RentalExtra: fleet.RentalExtraSchema,
  Booking: fleet.BookingSchema,
  UnitDayLock: fleet.UnitDayLockSchema,

  Product: commerce.ProductSchema,
  StockLevel: commerce.StockLevelSchema,
  StockMovement: commerce.StockMovementSchema,
  Supplier: commerce.SupplierSchema,
  PurchaseOrder: commerce.PurchaseOrderSchema,
  Cart: commerce.CartSchema,
  Order: commerce.OrderSchema,
  Payment: commerce.PaymentSchema,
  Refund: commerce.RefundSchema,
  Invoice: commerce.InvoiceSchema,
  Coupon: commerce.CouponSchema,

  ServiceOffering: ops.ServiceOfferingSchema,
  WorkOrder: ops.WorkOrderSchema,
  Plan: ops.PlanSchema,
  Subscription: ops.SubscriptionSchema,
  Review: ops.ReviewSchema,
  WishlistItem: ops.WishlistItemSchema,
  GarageVehicle: ops.GarageVehicleSchema,
  Notification: ops.NotificationSchema,
  WebhookEvent: ops.WebhookEventSchema,
  Counter: ops.CounterSchema,
} satisfies Record<string, Schema>;

export type ModelName = keyof typeof MODEL_SCHEMAS;

/** Model name constants: `M.Booking === 'Booking'`. */
export const M = Object.fromEntries(Object.keys(MODEL_SCHEMAS).map((k) => [k, k])) as { [K in ModelName]: K };

export type * from './schemas/catalog.schema.js';
export type * from './schemas/commerce.schema.js';
export type * from './schemas/fleet.schema.js';
export type * from './schemas/identity.schema.js';
export type * from './schemas/operations.schema.js';
