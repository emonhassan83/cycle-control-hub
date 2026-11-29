/**
 * CycleHub domain types (frontend view models).
 * Shapes follow docs/plan.md §4 so Phase 3 can map API responses onto them.
 */

export type ID = string;
export type ISODate = string;

/* ------------------------------------------------------------------ roles */

export type Role = "super_admin" | "business_owner" | "staff" | "mechanic" | "customer";

export interface SessionUser {
  id: ID;
  name: string;
  email: string;
  role: Role;
  organizationId?: ID;
  organizationName?: string;
  organizationStatus?: string;
  /** owner | staff | mechanic (business members only). */
  membershipRole?: string;
  branchIds?: ID[];
  avatarInitials: string;
}

/* ------------------------------------------------------------------ media */

/** Key into src/lib/media.ts. Resolves to a photo when available, otherwise generated artwork. */
export type MediaKey = string;

/* ---------------------------------------------------------------- catalog */

export type MotorcycleCategory =
  | "adventure"
  | "touring"
  | "cruiser"
  | "sport"
  | "naked"
  | "scrambler"
  | "dual-sport"
  | "electric";

export interface MotorcycleModel {
  id: ID;
  slug: string;
  make: string;
  model: string;
  year: number;
  category: MotorcycleCategory;
  tagline: string;
  description: string;
  highlights: string[];
  specs: {
    engine: string;
    displacementCc: number;
    powerHp: number;
    torqueNm: number;
    wetWeightKg: number;
    seatHeightMm: number;
    fuelCapacityL: number;
    transmission: string;
    abs: boolean;
    cruiseControl: boolean;
    riderModes: number;
  };
  color: string;
  media: MediaKey;
}

export interface Make {
  name: string;
  slug: string;
  models: { name: string; years: number[] }[];
}

/** A rider's selected vehicle used for fitment ("Shop by your bike" / Garage). */
export interface VehicleSelection {
  make: string;
  model: string;
  year: number;
}

export interface Fitment {
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
}

/* -------------------------------------------------------------- locations */

export interface Branch {
  id: ID;
  organizationId: ID;
  slug: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  hours: string;
  region: string;
  blurb: string;
  media: MediaKey;
}

export interface Organization {
  id: ID;
  name: string;
  slug: string;
  status: "pending" | "approved" | "suspended";
  plan: "starter" | "pro" | "enterprise";
  ownerName: string;
  email: string;
  branchCount: number;
  fleetSize: number;
  joinedAt: ISODate;
  monthlyGmv: number;
  commissionRate: number;
  stripeConnect: "not_started" | "pending" | "active" | "restricted";
}

/* ----------------------------------------------------------------- rentals */

export type InsuranceTier = "basic" | "premium";

export interface RentalOffer {
  id: ID;
  modelId: ID;
  branchId: ID;
  dailyRate: number;
  weeklyRate: number;
  deposit: number;
  mileageLimitPerDay: number;
  overagePerMile: number;
  unitsAvailable: number;
  rating: number;
  reviewCount: number;
  minAge: number;
}

export interface RentalAddOn {
  id: ID;
  name: string;
  description: string;
  pricePerDay: number;
}

export interface InsuranceOption {
  tier: InsuranceTier;
  name: string;
  pricePerDay: number;
  deductible: number;
  coverage: string[];
}

export type BookingStatus =
  | "pending_payment"
  | "confirmed"
  | "checked_out"
  | "returned"
  | "completed"
  | "cancelled";

export interface Booking {
  id: ID;
  reference: string;
  organizationId: ID;
  branchId: ID;
  customerId: ID;
  customerName: string;
  modelId: ID;
  unitId: ID;
  start: ISODate;
  end: ISODate;
  status: BookingStatus;
  insurance: InsuranceTier;
  addOnIds: ID[];
  total: number;
  deposit: number;
  depositStatus: "none" | "held" | "captured" | "released";
  licenseVerified: boolean;
}

export interface Experience {
  id: ID;
  slug: string;
  name: string;
  region: string;
  startBranchId: ID;
  days: number;
  distanceMi: number;
  difficulty: "easy" | "moderate" | "challenging";
  priceFrom: number;
  summary: string;
  highlights: string[];
  media: MediaKey;
}

/* ------------------------------------------------------------ marketplace */

export type Condition = "new" | "used" | "certified";

export interface SaleListing {
  id: ID;
  slug: string;
  modelId: ID;
  organizationId: ID;
  branchId: ID;
  condition: Condition;
  price: number;
  msrp?: number;
  mileage: number;
  color: string;
  vinLast6: string;
  status: "active" | "reserved" | "sold" | "draft";
  listedAt: ISODate;
  features: string[];
  media: MediaKey;
}

/* --------------------------------------------------------- parts & gear */

export type ProductGroup = "parts" | "gear" | "accessories";

export interface Category {
  id: ID;
  slug: string;
  name: string;
  group: ProductGroup;
  icon: string;
}

export interface Brand {
  id: ID;
  slug: string;
  name: string;
  tagline: string;
}

export type StockState = "in_stock" | "low_stock" | "backorder" | "out_of_stock";

export interface Product {
  id: ID;
  slug: string;
  sku: string;
  name: string;
  brandId: ID;
  categoryId: ID;
  origin: "oem" | "aftermarket";
  price: number;
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  stock: StockState;
  /** "universal" means it fits every motorcycle. */
  fitment: Fitment[] | "universal";
  description: string;
  specs: Record<string, string>;
  badges: ("new" | "deal" | "best_seller" | "exclusive")[];
  media: MediaKey;
}

export interface Review {
  id: ID;
  targetId: ID;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: ISODate;
  ride?: string;
  verified: boolean;
}

/* ------------------------------------------------------- cart & orders */

export type CartLineKind = "product" | "motorcycle" | "rental" | "service";

export interface CartLine {
  id: ID;
  kind: CartLineKind;
  refId: ID;
  title: string;
  subtitle?: string;
  unitPrice: number;
  quantity: number;
  media: MediaKey;
}

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "shipped"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled"
  | "refunded"
  | "partially_refunded";

export interface Order {
  id: ID;
  number: string;
  organizationId: ID;
  branchId: ID;
  customerId: ID;
  customerName: string;
  createdAt: ISODate;
  status: OrderStatus;
  fulfilment: "ship" | "pickup";
  items: { productId: ID; name: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
}

/* ------------------------------------------------------------ maintenance */

export type WorkOrderStatus =
  | "requested"
  | "scheduled"
  | "inspecting"
  | "awaiting_parts"
  | "in_progress"
  | "quality_check"
  | "ready"
  | "completed"
  | "cancelled";

export interface ServiceOffering {
  id: ID;
  name: string;
  description: string;
  durationHours: number;
  priceFrom: number;
  interval?: string;
}

export interface WorkOrder {
  id: ID;
  number: string;
  organizationId: ID;
  branchId: ID;
  customerId: ID;
  customerName: string;
  vehicle: string;
  mileage: number;
  serviceIds: ID[];
  complaint: string;
  status: WorkOrderStatus;
  priority: "low" | "normal" | "high";
  mechanicId?: ID;
  mechanicName?: string;
  scheduledFor: ISODate;
  partsUsed: { productId: ID; name: string; quantity: number; unitCost: number }[];
  laborHours: number;
  laborRate: number;
  notes: { author: string; at: ISODate; text: string }[];
  checklist: { label: string; result: "pass" | "attention" | "fail" | "pending" }[];
  photos: number;
}

/* -------------------------------------------------------------- inventory */

export type UnitStatus = "available" | "rented" | "reserved" | "maintenance" | "for_sale" | "sold" | "retired";

export interface InventoryUnit {
  id: ID;
  organizationId: ID;
  branchId: ID;
  modelId: ID;
  vinLast6: string;
  plate: string;
  purpose: "rental" | "sale" | "both";
  condition: Condition;
  status: UnitStatus;
  mileage: number;
  nextServiceAtMi: number;
  color: string;
}

export interface StockLevel {
  productId: ID;
  branchId: ID;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

export interface Supplier {
  id: ID;
  organizationId: ID;
  name: string;
  contact: string;
  email: string;
  leadTimeDays: number;
  openPOs: number;
}

/* ------------------------------------------------------------- billing */

export interface Plan {
  id: ID;
  audience: "customer" | "business";
  name: string;
  priceMonthly: number;
  priceYearly: number;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export interface PlatformUser {
  id: ID;
  name: string;
  email: string;
  role: Role;
  organizationId?: ID;
  status: "active" | "invited" | "blocked";
  lastActiveAt: ISODate;
  joinedAt: ISODate;
}

export interface Transaction {
  id: ID;
  organizationId: ID;
  type: "rental" | "order" | "service" | "subscription" | "refund" | "payout";
  reference: string;
  amount: number;
  fee: number;
  status: "succeeded" | "pending" | "failed" | "refunded";
  createdAt: ISODate;
}

export interface NotificationItem {
  id: ID;
  title: string;
  body: string;
  at: ISODate;
  read: boolean;
  kind: "booking" | "order" | "service" | "stock" | "billing" | "system";
}

export interface GarageVehicle {
  id: ID;
  customerId: ID;
  nickname: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  lastServiceAt: ISODate;
  nextServiceDueMi: number;
  healthScore: number;
}
