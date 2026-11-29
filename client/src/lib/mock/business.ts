/**
 * Phase 1 mock data for the Business Owner portal that is not shared with other
 * portals. Every row carries an organizationId so the data layer can scope it.
 * "Today" = 2026-11-28.
 */
import type { ID, ISODate } from "@/types";

export interface PurchaseOrder {
  id: ID;
  number: string;
  organizationId: ID;
  supplierId: ID;
  items: { sku: string; name: string; quantity: number; unitCost: number }[];
  total: number;
  status: "draft" | "ordered" | "shipped" | "received" | "cancelled";
  createdAt: ISODate;
  eta: ISODate;
}

const po = (
  id: string,
  organizationId: string,
  supplierId: string,
  status: PurchaseOrder["status"],
  createdAt: string,
  eta: string,
  items: PurchaseOrder["items"],
): PurchaseOrder => ({
  id,
  number: `PO-${id.slice(3)}`,
  organizationId,
  supplierId,
  status,
  createdAt,
  eta,
  items,
  total: items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
});

export const purchaseOrders: PurchaseOrder[] = [
  po("po_2041", "org_iron", "sp_1", "shipped", "2026-11-22", "2026-11-30", [
    { sku: "APX-BP-1301", name: "Sintered Front Brake Pads", quantity: 24, unitCost: 22 },
    { sku: "OEM-OK-1300", name: "Oil Service Kit (Boxer)", quantity: 12, unitCost: 34 },
  ]),
  po("po_2042", "org_iron", "sp_1", "ordered", "2026-11-26", "2026-12-02", [{ sku: "APX-BR-1923", name: "Floating Brake Rotor", quantity: 6, unitCost: 118 }]),
  po("po_2043", "org_iron", "sp_2", "ordered", "2026-11-24", "2026-12-03", [
    { sku: "IRC-SP-690", name: "Skid Plate (Enduro)", quantity: 4, unitCost: 96 },
    { sku: "HAL-AL-2000", name: "LED Auxiliary Light Kit", quantity: 8, unitCost: 71 },
  ]),
  po("po_2044", "org_iron", "sp_3", "draft", "2026-11-28", "2026-12-08", [{ sku: "GRP-TR-ADV1", name: "Adventure Tire Set", quantity: 10, unitCost: 188 }]),
  po("po_2039", "org_iron", "sp_2", "received", "2026-11-08", "2026-11-14", [{ sku: "HAL-LB-14S", name: "Lithium Battery YTZ14S", quantity: 10, unitCost: 92 }]),
  po("po_2036", "org_iron", "sp_4", "received", "2026-10-20", "2026-10-29", [{ sku: "OEM-OK-1923", name: "Oil Service Kit (Big Twin)", quantity: 16, unitCost: 31 }]),
  po("po_9001", "org_ridge", "sp_9", "ordered", "2026-11-20", "2026-12-01", [{ sku: "APX-BP-1301", name: "Sintered Front Brake Pads", quantity: 8, unitCost: 22 }]),
];

export interface MonthlyPoint {
  organizationId: ID;
  month: string;
  rentals: number;
  parts: number;
  service: number;
  sales: number;
  rentalDays: number;
  rentalCount: number;
}

const monthNames = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const seasonal = [0.7, 0.62, 0.66, 0.8, 0.95, 1.1, 1.3, 1.38, 1.25, 1.05, 0.9, 0.98];
export const monthlySeries: MonthlyPoint[] = monthNames.map((month, i) => ({
  organizationId: "org_iron",
  month,
  rentals: Math.round(61_000 * seasonal[i]),
  parts: Math.round(21_500 * (0.85 + (i % 4) * 0.08)),
  service: Math.round(12_800 * (0.9 + (i % 3) * 0.06)),
  sales: Math.round(34_000 * (0.5 + ((i * 7) % 10) / 10)),
  rentalDays: Math.round(330 * seasonal[i]),
  rentalCount: Math.round(92 * seasonal[i]),
}));

export interface SeasonalRule {
  id: ID;
  organizationId: ID;
  name: string;
  start: ISODate;
  end: ISODate;
  adjustmentPct: number;
}
export const seasonalRules: SeasonalRule[] = [
  { id: "sr_1", organizationId: "org_iron", name: "Summer peak", start: "2026-06-15", end: "2026-08-31", adjustmentPct: 20 },
  { id: "sr_2", organizationId: "org_iron", name: "Holiday weeks", start: "2026-12-20", end: "2027-01-03", adjustmentPct: 15 },
  { id: "sr_3", organizationId: "org_iron", name: "Winter low season", start: "2027-01-10", end: "2027-02-28", adjustmentPct: -10 },
];

export interface DurationDiscount {
  id: ID;
  organizationId: ID;
  minDays: number;
  discountPct: number;
}
export const durationDiscounts: DurationDiscount[] = [
  { id: "dd_1", organizationId: "org_iron", minDays: 3, discountPct: 5 },
  { id: "dd_2", organizationId: "org_iron", minDays: 7, discountPct: 10 },
  { id: "dd_3", organizationId: "org_iron", minDays: 14, discountPct: 15 },
];

export interface BranchOps {
  branchId: ID;
  organizationId: ID;
  staffIds: ID[];
  manager: string;
}
export const branchOps: BranchOps[] = [
  { branchId: "br_den", organizationId: "org_iron", staffIds: ["u_staff", "u_mech", "u_mech2"], manager: "Riley Moreno" },
  { branchId: "br_las", organizationId: "org_iron", staffIds: ["u_staff2", "u_mech2"], manager: "Nina Patel" },
  { branchId: "br_lax", organizationId: "org_iron", staffIds: ["u_staff2"], manager: "Nina Patel" },
];

/** Staff to branch assignment for the team page. */
export const staffAssignments: { userId: ID; organizationId: ID; branchIds: ID[] }[] = [
  { userId: "u_owner", organizationId: "org_iron", branchIds: ["br_den", "br_las", "br_lax"] },
  { userId: "u_staff", organizationId: "org_iron", branchIds: ["br_den"] },
  { userId: "u_staff2", organizationId: "org_iron", branchIds: ["br_las", "br_lax"] },
  { userId: "u_mech", organizationId: "org_iron", branchIds: ["br_den"] },
  { userId: "u_mech2", organizationId: "org_iron", branchIds: ["br_den", "br_las"] },
];

export const rolePermissions: { permission: string; business_owner: boolean; staff: boolean; mechanic: boolean }[] = [
  { permission: "View bookings & orders", business_owner: true, staff: true, mechanic: false },
  { permission: "Confirm / cancel bookings", business_owner: true, staff: true, mechanic: false },
  { permission: "Issue refunds", business_owner: true, staff: false, mechanic: false },
  { permission: "Manage fleet & listings", business_owner: true, staff: true, mechanic: false },
  { permission: "Adjust stock & transfers", business_owner: true, staff: true, mechanic: false },
  { permission: "Create purchase orders", business_owner: true, staff: false, mechanic: false },
  { permission: "Work orders & checklists", business_owner: true, staff: true, mechanic: true },
  { permission: "View finance & payouts", business_owner: true, staff: false, mechanic: false },
  { permission: "Manage team & roles", business_owner: true, staff: false, mechanic: false },
  { permission: "Billing & subscription", business_owner: true, staff: false, mechanic: false },
];

export interface Invoice {
  id: ID;
  organizationId: ID;
  number: string;
  description: string;
  amount: number;
  issuedAt: ISODate;
  status: "paid" | "pending" | "failed";
}
export const invoices: Invoice[] = [
  { id: "inv_1", organizationId: "org_iron", number: "INV-2611-01", description: "Platform commission, October", amount: 14_744, issuedAt: "2026-11-01", status: "paid" },
  { id: "inv_2", organizationId: "org_iron", number: "INV-2611-02", description: "Pro plan, November", amount: 199, issuedAt: "2026-11-01", status: "paid" },
  { id: "inv_3", organizationId: "org_iron", number: "INV-2610-02", description: "Pro plan, October", amount: 199, issuedAt: "2026-10-01", status: "paid" },
  { id: "inv_4", organizationId: "org_iron", number: "INV-2610-01", description: "Platform commission, September", amount: 13_212, issuedAt: "2026-10-01", status: "paid" },
  { id: "inv_5", organizationId: "org_iron", number: "INV-2612-02", description: "Pro plan, December", amount: 199, issuedAt: "2026-12-01", status: "pending" },
];

export interface Payout {
  id: ID;
  organizationId: ID;
  reference: string;
  amount: number;
  status: "paid" | "pending";
  date: ISODate;
}
export const payouts: Payout[] = [
  { id: "pay_w47", organizationId: "org_iron", reference: "Payout, week 47", amount: 18_420.5, status: "paid", date: "2026-11-24" },
  { id: "pay_w46", organizationId: "org_iron", reference: "Payout, week 46", amount: 16_905.2, status: "paid", date: "2026-11-17" },
  { id: "pay_w45", organizationId: "org_iron", reference: "Payout, week 45", amount: 15_388.75, status: "paid", date: "2026-11-10" },
  { id: "pay_w48", organizationId: "org_iron", reference: "Payout, week 48", amount: 12_640, status: "pending", date: "2026-12-01" },
];

export interface OrgFinance {
  organizationId: ID;
  available: number;
  pending: number;
  nextPayoutOn: ISODate;
  stripeConnect: "Active";
}
export const orgFinance: OrgFinance[] = [
  { organizationId: "org_iron", available: 9_825.4, pending: 12_640, nextPayoutOn: "2026-12-01", stripeConnect: "Active" },
];

export interface OrgSubscription {
  organizationId: ID;
  planId: string;
  renewsOn: ISODate;
  seatsUsed: number;
  seatsLimit: number;
  branchesUsed: number;
  branchesLimit: number;
  bikesUsed: number;
}
export const orgSubscriptions: OrgSubscription[] = [
  { organizationId: "org_iron", planId: "pl_biz_pro", renewsOn: "2026-12-01", seatsUsed: 5, seatsLimit: 15, branchesUsed: 3, branchesLimit: 5, bikesUsed: 46 },
];

export interface OrgProfile {
  organizationId: ID;
  name: string;
  contactEmail: string;
  contactPhone: string;
  taxId: string;
  address: string;
  minAge: number;
  cancellationWindowHours: number;
  lateReturnFeePerHour: number;
  notifications: Record<string, boolean>;
}
export const orgProfiles: OrgProfile[] = [
  {
    organizationId: "org_iron",
    name: "Iron Horizon Moto Co.",
    contactEmail: "owner@ironhorizon.example",
    contactPhone: "(303) 555-0100",
    taxId: "84-2917365",
    address: "2150 Blake St, Denver, CO 80205",
    minAge: 21,
    cancellationWindowHours: 48,
    lateReturnFeePerHour: 25,
    notifications: { newBooking: true, lowStock: true, newOrder: true, payout: true, workOrder: false, weeklyDigest: true },
  },
];

export const listingViews: Record<string, number> = {
  sl_1: 412, sl_2: 538, sl_3: 297, sl_4: 689, sl_7: 154, sl_8: 376, sl_10: 221, sl_12: 303,
};

export const topSellers: { organizationId: ID; name: string; units: number; revenue: number }[] = [
  { organizationId: "org_iron", name: "Oil Service Kit (Boxer)", units: 64, revenue: 4_160 },
  { organizationId: "org_iron", name: "Sintered Front Brake Pads", units: 58, revenue: 3_364 },
  { organizationId: "org_iron", name: "Stratos Voyager Helmet", units: 22, revenue: 6_380 },
  { organizationId: "org_iron", name: "Adventure Tire Set", units: 19, revenue: 7_030 },
  { organizationId: "org_iron", name: "Mesh Intercom Duo", units: 17, revenue: 3_383 },
];

export const serviceThroughput: { organizationId: ID; month: string; completed: number; avgTurnaroundDays: number }[] = monthNames
  .slice(-6)
  .map((month, i) => ({ organizationId: "org_iron", month, completed: [38, 44, 51, 47, 40, 36][i], avgTurnaroundDays: [2.4, 2.2, 2.6, 2.3, 2.1, 2.5][i] }));

export const unitDocuments: { name: string; kind: string; updated: ISODate }[] = [
  { name: "Registration", kind: "PDF", updated: "2026-01-12" },
  { name: "Insurance certificate", kind: "PDF", updated: "2026-03-01" },
  { name: "Last inspection report", kind: "PDF", updated: "2026-06-14" },
];
