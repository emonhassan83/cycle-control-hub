/** UI-facing types for the Super Admin portal. Money is in dollars (the data layer converts from API cents). */

export type OrgStatus = "pending" | "approved" | "suspended" | "rejected";

export interface AdminOrg {
  id: string;
  name: string;
  slug: string;
  status: OrgStatus;
  statusReason: string;
  planCode: string;
  ownerName: string;
  ownerEmail: string;
  email: string;
  phone: string;
  branchCount: number;
  fleetSize: number;
  createdAt: string;
  approvedAt: string;
  /** Per-business commission in basis points, or null when the plan default applies. */
  commissionBps: number | null;
  stripeConnect: string;
}

export interface AdminOrgDetail extends AdminOrg {
  branches: { id: string; name: string; slug: string; city: string; state: string; phone: string; hours: string; active: boolean }[];
  members: { id: string; name: string; email: string; role: string; status: string }[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  organizationId: string;
  orgName: string;
  membershipRole: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string;
  orgName: string;
  ip: string;
  detail: string;
  at: string;
}

export interface AdminPayment {
  id: string;
  purpose: string;
  status: string;
  amount: number;
  refunded: number;
  fee: number;
  customer: string;
  businesses: string;
  createdAt: string;
}

export interface AdminRefund {
  id: string;
  paymentId: string;
  business: string;
  amount: number;
  reason: string;
  status: string;
  requestedBy: string;
  createdAt: string;
}

export interface AdminWebhookEvent {
  id: string;
  eventId: string;
  type: string;
  status: string;
  attempts: number;
  error: string;
  createdAt: string;
}

export interface AdminPlan {
  code: string;
  audience: "customer" | "business";
  name: string;
  tagline: string;
  priceMonthly: number;
  priceYearly: number;
  features: string[];
  highlighted: boolean;
  commissionBps: number | null;
  rentalDiscountBps: number;
  active: boolean;
  stripeSynced: boolean;
}

export interface AdminSubscription {
  id: string;
  subscriber: string;
  audience: string;
  planCode: string;
  interval: string;
  status: string;
  renewsAt: string;
  cancelAtPeriodEnd: boolean;
}

export type ReviewStatus = "published" | "hidden" | "flagged";

export interface AdminReview {
  id: string;
  targetType: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: ReviewStatus;
  createdAt: string;
}

export interface MonthPoint {
  month: string;
  label: string;
  total: number;
  order: number;
  booking: number;
  work_order: number;
  subscription: number;
}

export interface AdminOverview {
  gmvTotal: number;
  gmv30: number;
  platformFees: number;
  orgsByStatus: Record<string, number>;
  usersByRole: Record<string, number>;
  activeBookings: number;
  orders30: number;
  months: MonthPoint[];
  topOrgs: { organizationId: string; name: string; gross: number; payments: number }[];
}

export interface CatalogMake { id: string; name: string; country: string; active: boolean }
export interface CatalogModel { id: string; makeId: string; make: string; model: string; year: number; category: string; active: boolean }
export interface CatalogCategory { id: string; name: string; group: string; icon: string; sort: number }
export interface CatalogBrand { id: string; name: string; tagline: string }
