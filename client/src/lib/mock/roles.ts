/**
 * Phase 1 mock rows for the Staff, Mechanic and Customer portals
 * (tasks, parts requests, loyalty, saved cards, invoices, company & licence).
 * "Today" is 2026-11-28 (see ops.ts MOCK_TODAY).
 */

export interface OpsTask {
  id: string;
  organizationId: string;
  branchId: string;
  title: string;
  category: "cleaning" | "charging" | "stock" | "admin" | "safety";
  assignee: string;
  /** Local datetime, e.g. 2026-11-28T14:00 */
  due: string;
  done: boolean;
}

export const opsTasks: OpsTask[] = [
  { id: "tk_1", organizationId: "org_iron", branchId: "br_den", title: "Wash and detail 3 bikes for today's pickups", category: "cleaning", assignee: "Riley Moreno", due: "2026-11-28T09:00", done: true },
  { id: "tk_2", organizationId: "org_iron", branchId: "br_den", title: "Charge the electric demo unit to 100%", category: "charging", assignee: "Nina Patel", due: "2026-11-28T11:00", done: false },
  { id: "tk_3", organizationId: "org_iron", branchId: "br_den", title: "Restock rental helmets (M and L)", category: "stock", assignee: "Riley Moreno", due: "2026-11-28T13:00", done: false },
  { id: "tk_4", organizationId: "org_iron", branchId: "br_den", title: "Print agreements for Sunday pickups", category: "admin", assignee: "Nina Patel", due: "2026-11-28T16:00", done: false },
  { id: "tk_5", organizationId: "org_iron", branchId: "br_den", title: "Check tyre pressures on all returns", category: "safety", assignee: "Riley Moreno", due: "2026-11-28T18:30", done: false },
  { id: "tk_6", organizationId: "org_iron", branchId: "br_den", title: "Cycle count of brake pads and oil kits", category: "stock", assignee: "Nina Patel", due: "2026-11-29T10:00", done: false },
  { id: "tk_7", organizationId: "org_ridge", branchId: "br_ash", title: "Wash fleet", category: "cleaning", assignee: "Owen Brooks", due: "2026-11-28T10:00", done: false },
];

export interface PartsRequest {
  id: string;
  organizationId: string;
  mechanicId: string;
  productId: string;
  name: string;
  quantity: number;
  workOrderId: string;
  workOrderNumber: string;
  urgency: "low" | "normal" | "urgent";
  status: "requested" | "approved" | "ordered" | "received" | "rejected";
  createdAt: string;
}

export const partsRequests: PartsRequest[] = [
  { id: "pr_1", organizationId: "org_iron", mechanicId: "u_mech", productId: "p_pads_gs", name: "Sintered Front Brake Pads", quantity: 2, workOrderId: "wo_301", workOrderNumber: "CH-W-301", urgency: "normal", status: "received", createdAt: "2026-11-26" },
  { id: "pr_2", organizationId: "org_iron", mechanicId: "u_mech", productId: "p_aux_lights", name: "Auxiliary LED Lights", quantity: 1, workOrderId: "wo_303", workOrderNumber: "CH-W-303", urgency: "low", status: "ordered", createdAt: "2026-11-27" },
  { id: "pr_3", organizationId: "org_iron", mechanicId: "u_mech", productId: "p_chain_kit", name: "Chain & Sprocket Kit", quantity: 1, workOrderId: "wo_302", workOrderNumber: "CH-W-302", urgency: "urgent", status: "requested", createdAt: "2026-11-28" },
  { id: "pr_4", organizationId: "org_iron", mechanicId: "u_mech2", productId: "p_tire_adv", name: "Adventure Tyre Set", quantity: 1, workOrderId: "wo_304", workOrderNumber: "CH-W-304", urgency: "normal", status: "approved", createdAt: "2026-11-27" },
];

export interface LoyaltyEntry {
  id: string;
  customerId: string;
  date: string;
  label: string;
  points: number;
}

export const loyaltyEntries: LoyaltyEntry[] = [
  { id: "lp_1", customerId: "u_cust", date: "2026-11-27", label: "Order CH-O-5001", points: 48 },
  { id: "lp_2", customerId: "u_cust", date: "2026-11-12", label: "Order CH-O-5005", points: 62 },
  { id: "lp_3", customerId: "u_cust", date: "2026-10-07", label: "Rental CH-R-1009 (2x Rider+ bonus)", points: 410 },
  { id: "lp_4", customerId: "u_cust", date: "2026-09-20", label: "Redeemed: $25 parts credit", points: -500 },
  { id: "lp_5", customerId: "u_cust", date: "2026-06-14", label: "Service CH-W-306", points: 57 },
  { id: "lp_6", customerId: "u_cust", date: "2026-05-09", label: "Welcome bonus", points: 250 },
];

export interface SavedCard {
  id: string;
  customerId: string;
  brand: "Visa" | "Mastercard" | "Amex";
  last4: string;
  exp: string;
  isDefault: boolean;
}

export const savedCards: SavedCard[] = [
  { id: "pm_1", customerId: "u_cust", brand: "Visa", last4: "4242", exp: "08/28", isDefault: true },
  { id: "pm_2", customerId: "u_cust", brand: "Mastercard", last4: "4444", exp: "02/27", isDefault: false },
];

export interface CustomerInvoice {
  id: string;
  customerId: string;
  number: string;
  date: string;
  description: string;
  amount: number;
  status: "paid" | "pending" | "refunded";
  billedToCompany: boolean;
}

export const customerInvoices: CustomerInvoice[] = [
  { id: "inv_1", customerId: "u_cust", number: "INV-2026-0412", date: "2026-11-27", description: "Order CH-O-5001", amount: 241.43, status: "paid", billedToCompany: false },
  { id: "inv_2", customerId: "u_cust", number: "INV-2026-0409", date: "2026-11-26", description: "Rental CH-R-1001 (Denver)", amount: 1191, status: "paid", billedToCompany: true },
  { id: "inv_3", customerId: "u_cust", number: "INV-2026-0388", date: "2026-11-12", description: "Order CH-O-5005", amount: 276.5, status: "paid", billedToCompany: false },
  { id: "inv_4", customerId: "u_cust", number: "INV-2026-0372", date: "2026-11-28", description: "Rental CH-R-1005 (Los Angeles)", amount: 1232, status: "pending", billedToCompany: true },
  { id: "inv_5", customerId: "u_cust", number: "INV-2026-0301", date: "2026-10-07", description: "Rental CH-R-1009 (Asheville)", amount: 1032, status: "paid", billedToCompany: true },
  { id: "inv_6", customerId: "u_cust", number: "INV-2026-0188", date: "2026-06-14", description: "Service CH-W-306", amount: 284.6, status: "paid", billedToCompany: false },
];

export interface CompanyProfile {
  customerId: string;
  companyName: string;
  taxId: string;
  billingAddress: string;
  billingEmail: string;
  requirePO: boolean;
  poReference: string;
  invoiceToCompany: boolean;
}

export const companyProfiles: CompanyProfile[] = [
  { customerId: "u_cust", companyName: "Park Outdoor Guides LLC", taxId: "84-1234567", billingAddress: "1450 Larimer St, Suite 300, Denver, CO 80202", billingEmail: "accounts@parkguides.example", requirePO: false, poReference: "", invoiceToCompany: true },
];

export interface LicenceDetails {
  customerId: string;
  number: string;
  state: string;
  expiry: string;
  phone: string;
  verified: boolean;
}

export const licences: LicenceDetails[] = [
  { customerId: "u_cust", number: "D-4471-9902", state: "CO", expiry: "2029-03-15", phone: "+1 303 555 0142", verified: true },
  { customerId: "u_cust2", number: "K-2208-1177", state: "CO", expiry: "2028-07-01", phone: "+1 720 555 0190", verified: false },
  { customerId: "u_cust3", number: "M-9031-4420", state: "CA", expiry: "2027-12-20", phone: "+1 310 555 0111", verified: true },
  { customerId: "u_cust4", number: "T-1180-6631", state: "TX", expiry: "2026-09-30", phone: "+1 214 555 0170", verified: true },
  { customerId: "u_cust5", number: "L-5520-3308", state: "NV", expiry: "2030-01-12", phone: "+1 702 555 0133", verified: true },
];
