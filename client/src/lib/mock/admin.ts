/**
 * Phase 1 mock data for the Super Admin portal (series, audit log, webhooks,
 * payouts, subscriptions, review moderation). "Today" = 2026-11-28.
 */
import type { Transaction } from "@/types";

/* -------------------------------------------------------------- time series */

export interface MonthPoint {
  label: string;
  month: string; // YYYY-MM
  gmv: number;
  revenue: number;
  rentals: number;
  sales: number;
  parts: number;
  service: number;
}

const monthLabels = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const monthKeys = ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
// Deterministic seasonality (riding season peaks mid-year).
const season = [0.62, 0.55, 0.6, 0.78, 0.92, 1.05, 1.22, 1.3, 1.24, 1.08, 0.96, 0.9];

export const monthlySeries: MonthPoint[] = monthLabels.map((label, i) => {
  const growth = 1 + i * 0.045;
  const gmv = Math.round(150_000 * season[i] * growth);
  return {
    label,
    month: monthKeys[i],
    gmv,
    revenue: Math.round(gmv * 0.082 + 1_900 + i * 140),
    rentals: Math.round(gmv * 0.46),
    sales: Math.round(gmv * 0.27),
    parts: Math.round(gmv * 0.17),
    service: Math.round(gmv * 0.1),
  };
});

export const revenueMix = [
  { name: "Rentals", value: 38_900 },
  { name: "Motorcycle sales", value: 21_400 },
  { name: "Parts & gear", value: 11_700 },
  { name: "Service", value: 7_300 },
  { name: "Subscriptions", value: 9_650 },
];

export const todayStats = { ordersToday: 27, activeRentals: 63 };

export interface ActivityItem {
  id: string;
  text: string;
  at: string;
  kind: "business" | "billing" | "review" | "security" | "system";
}

export const platformActivity: ActivityItem[] = [
  { id: "ac1", text: "Tidewater Cycle Works submitted onboarding for review", at: "2026-11-28T08:41:00Z", kind: "business" },
  { id: "ac2", text: "Payout of $18,420.50 sent to Iron Horizon Moto Co.", at: "2026-11-28T06:10:00Z", kind: "billing" },
  { id: "ac3", text: "Review flagged by 2 users on Stratos modular helmet", at: "2026-11-27T21:05:00Z", kind: "review" },
  { id: "ac4", text: "Customer Maya Lopez was blocked after chargeback", at: "2026-11-27T16:30:00Z", kind: "security" },
  { id: "ac5", text: "Webhook payment_intent.succeeded retried and de-duplicated", at: "2026-11-27T11:12:00Z", kind: "system" },
  { id: "ac6", text: "Mesa Moto Garage started Stripe Connect onboarding", at: "2026-11-26T15:48:00Z", kind: "business" },
];

/* ------------------------------------------------------------- transactions */

/** Extra rows so the cross-organisation payments table is not single-tenant. */
export const extraTransactions: Transaction[] = [
  { id: "tx_11", organizationId: "org_ridge", type: "rental", reference: "CH-R-2001", amount: 864, fee: 86.4, status: "succeeded", createdAt: "2026-11-27" },
  { id: "tx_12", organizationId: "org_ridge", type: "order", reference: "CH-O-6001", amount: 142.8, fee: 14.28, status: "succeeded", createdAt: "2026-11-26" },
  { id: "tx_13", organizationId: "org_ridge", type: "subscription", reference: "Starter plan · Nov", amount: 79, fee: 0, status: "succeeded", createdAt: "2026-11-01" },
  { id: "tx_14", organizationId: "org_ridge", type: "service", reference: "CH-W-410", amount: 318, fee: 31.8, status: "pending", createdAt: "2026-11-28" },
  { id: "tx_15", organizationId: "org_north", type: "order", reference: "CH-O-7001", amount: 96, fee: 9.6, status: "failed", createdAt: "2026-11-15" },
  { id: "tx_16", organizationId: "org_iron", type: "refund", reference: "CH-R-1002", amount: -420, fee: 0, status: "refunded", createdAt: "2026-11-23" },
];

export interface Payout {
  id: string;
  organizationId: string;
  period: string;
  amount: number;
  status: "paid" | "pending" | "failed";
  arrival: string;
}

export const payouts: Payout[] = [
  { id: "po_1", organizationId: "org_iron", period: "Week 47", amount: 18_420.5, status: "paid", arrival: "2026-11-26" },
  { id: "po_2", organizationId: "org_ridge", period: "Week 47", amount: 6_112.8, status: "paid", arrival: "2026-11-26" },
  { id: "po_3", organizationId: "org_iron", period: "Week 48", amount: 19_870.25, status: "pending", arrival: "2026-12-03" },
  { id: "po_4", organizationId: "org_ridge", period: "Week 48", amount: 5_980.4, status: "pending", arrival: "2026-12-03" },
  { id: "po_5", organizationId: "org_north", period: "Week 46", amount: 412, status: "failed", arrival: "2026-11-19" },
];

export interface Refund {
  id: string;
  organizationId: string;
  reference: string;
  amount: number;
  reason: string;
  status: "succeeded" | "pending";
  createdAt: string;
}

export const refunds: Refund[] = [
  { id: "rf_1", organizationId: "org_iron", reference: "CH-R-1002", amount: 420, reason: "Cancelled > 48h before pickup", status: "succeeded", createdAt: "2026-11-23" },
  { id: "rf_2", organizationId: "org_ridge", reference: "CH-O-5006", amount: 389, reason: "Part did not fit (return)", status: "succeeded", createdAt: "2026-11-22" },
  { id: "rf_3", organizationId: "org_iron", reference: "CH-O-5004", amount: 64.5, reason: "Damaged in transit", status: "pending", createdAt: "2026-11-27" },
];

export interface WebhookEvent {
  id: string;
  /** Row key (event ids repeat when Stripe retries). */
  deliveryId: string;
  type: string;
  receivedAt: string;
  status: "processed" | "duplicate_ignored" | "failed";
  note: string;
}

export const webhookEvents: WebhookEvent[] = [
  { deliveryId: "d1", id: "evt_1Q9aXr", type: "payment_intent.succeeded", receivedAt: "2026-11-28T08:12:04Z", status: "processed", note: "Booking CH-R-1005 marked paid" },
  { deliveryId: "d2", id: "evt_1Q9aXr", type: "payment_intent.succeeded", receivedAt: "2026-11-28T08:12:19Z", status: "duplicate_ignored", note: "Event id already stored; no side effects" },
  { deliveryId: "d3", id: "evt_1Q9bKd", type: "charge.refunded", receivedAt: "2026-11-27T17:40:51Z", status: "processed", note: "Refund recorded for CH-O-5004" },
  { deliveryId: "d4", id: "evt_1Q9c2M", type: "account.updated", receivedAt: "2026-11-27T10:02:33Z", status: "processed", note: "Mesa Moto Garage requirements updated" },
  { deliveryId: "d5", id: "evt_1Q9c2M", type: "account.updated", receivedAt: "2026-11-27T10:02:41Z", status: "duplicate_ignored", note: "Retry from Stripe; already processed" },
  { deliveryId: "d6", id: "evt_1Q9d8P", type: "payout.failed", receivedAt: "2026-11-19T04:20:10Z", status: "processed", note: "Northline payout flagged; org notified" },
  { deliveryId: "d7", id: "evt_1Q9e1Z", type: "invoice.payment_failed", receivedAt: "2026-11-18T09:15:00Z", status: "failed", note: "Handler timeout; scheduled for retry" },
];

/* ----------------------------------------------------------- subscriptions */

export interface ActiveSubscription {
  id: string;
  subscriber: string;
  audience: "business" | "customer";
  plan: string;
  interval: "monthly" | "yearly";
  amount: number;
  status: "active" | "pending" | "cancelled";
  renewsAt: string;
}

export const activeSubscriptions: ActiveSubscription[] = [
  { id: "sub_1", subscriber: "Iron Horizon Moto Co.", audience: "business", plan: "Pro", interval: "monthly", amount: 199, status: "active", renewsAt: "2026-12-01" },
  { id: "sub_2", subscriber: "Blue Ridge Rides", audience: "business", plan: "Starter", interval: "monthly", amount: 79, status: "active", renewsAt: "2026-12-01" },
  { id: "sub_3", subscriber: "Northline Motorsports", audience: "business", plan: "Starter", interval: "monthly", amount: 79, status: "cancelled", renewsAt: "2026-12-09" },
  { id: "sub_4", subscriber: "Jordan Park", audience: "customer", plan: "Rider+", interval: "yearly", amount: 99, status: "active", renewsAt: "2027-05-09" },
  { id: "sub_5", subscriber: "Samira Khan", audience: "customer", plan: "Road Club", interval: "monthly", amount: 24.99, status: "active", renewsAt: "2026-12-22" },
  { id: "sub_6", subscriber: "Chris Dalton", audience: "customer", plan: "Rider+", interval: "monthly", amount: 9.99, status: "active", renewsAt: "2026-12-03" },
  { id: "sub_7", subscriber: "Diego Martins", audience: "customer", plan: "Road Club", interval: "yearly", amount: 249, status: "active", renewsAt: "2027-01-18" },
];

export const subscriptionStats = {
  mrr: 9_650,
  mrrDelta: 6.2,
  activeBusinessSubs: 2,
  activeCustomerSubs: 1_184,
  churnRate: 2.8,
  churnDelta: -0.4,
};

/* ----------------------------------------------------------------- reviews */

export type ModerationStatus = "pending" | "approved" | "hidden" | "flagged";

export interface ReviewQueueItem {
  reviewId: string;
  status: ModerationStatus;
  flags: number;
  targetType: "Motorcycle" | "Part" | "Rental";
  targetName: string;
}

export const reviewQueue: ReviewQueueItem[] = [
  { reviewId: "rv_1", status: "approved", flags: 0, targetType: "Rental", targetName: "BMW R 1300 GS rental" },
  { reviewId: "rv_2", status: "pending", flags: 0, targetType: "Rental", targetName: "BMW R 1300 GS rental" },
  { reviewId: "rv_3", status: "approved", flags: 0, targetType: "Rental", targetName: "Harley-Davidson Road Glide rental" },
  { reviewId: "rv_4", status: "pending", flags: 0, targetType: "Part", targetName: "Stratos modular helmet" },
  { reviewId: "rv_5", status: "flagged", flags: 2, targetType: "Part", targetName: "Stratos modular helmet" },
  { reviewId: "rv_6", status: "approved", flags: 0, targetType: "Part", targetName: "Brake pads (GS)" },
  { reviewId: "rv_7", status: "pending", flags: 1, targetType: "Part", targetName: "Adventure tire set" },
  { reviewId: "rv_8", status: "hidden", flags: 3, targetType: "Rental", targetName: "Triumph Tiger 900 rental" },
];

/* ---------------------------------------------------------------- audit log */

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  category: "business" | "user" | "billing" | "catalog" | "settings" | "security";
  target: string;
  organizationId?: string;
  ip: string;
  at: string;
}

export const auditLog: AuditEntry[] = [
  { id: "au_1", actor: "Avery Chen", action: "business.approve", category: "business", target: "Blue Ridge Rides", organizationId: "org_ridge", ip: "203.0.113.24", at: "2026-11-28T09:02:11Z" },
  { id: "au_2", actor: "Avery Chen", action: "commission.override", category: "billing", target: "Iron Horizon Moto Co. (8% to 7.5%)", organizationId: "org_iron", ip: "203.0.113.24", at: "2026-11-27T15:41:50Z" },
  { id: "au_3", actor: "Avery Chen", action: "user.block", category: "user", target: "maya@example.com", ip: "203.0.113.24", at: "2026-11-27T16:30:02Z" },
  { id: "au_4", actor: "Jules Archer", action: "review.hide", category: "catalog", target: "Review rv_8 (Tiger 900)", ip: "198.51.100.77", at: "2026-11-27T12:18:44Z" },
  { id: "au_5", actor: "Avery Chen", action: "business.suspend", category: "business", target: "Northline Motorsports", organizationId: "org_north", ip: "203.0.113.24", at: "2026-11-20T10:05:09Z" },
  { id: "au_6", actor: "Jules Archer", action: "catalog.model.create", category: "catalog", target: "Zero SR/S 2026", ip: "198.51.100.77", at: "2026-11-19T14:22:31Z" },
  { id: "au_7", actor: "Avery Chen", action: "settings.update", category: "settings", target: "Default commission (10%)", ip: "203.0.113.24", at: "2026-11-15T08:44:00Z" },
  { id: "au_8", actor: "Avery Chen", action: "payout.retry", category: "billing", target: "Payout po_5 (Northline)", organizationId: "org_north", ip: "203.0.113.24", at: "2026-11-14T17:09:26Z" },
  { id: "au_9", actor: "System", action: "auth.lockout", category: "security", target: "jordan@example.com (5 failed logins)", ip: "192.0.2.150", at: "2026-11-12T03:14:15Z" },
  { id: "au_10", actor: "Jules Archer", action: "user.invite", category: "user", target: "support2@cyclehub.example", ip: "198.51.100.77", at: "2026-11-10T11:30:00Z" },
];

/* ------------------------------------------------------- commission rules */

export const commissionRules = [
  { planId: "pl_biz_starter", plan: "Starter", rate: 10 },
  { planId: "pl_biz_pro", plan: "Pro", rate: 8 },
  { planId: "pl_biz_enterprise", plan: "Enterprise", rate: 6 },
];

/** Overrides keyed by organization id (percent). */
export const commissionOverrides: { organizationId: string; rate: number; reason: string }[] = [
  { organizationId: "org_iron", rate: 7.5, reason: "Volume agreement 2026" },
];
