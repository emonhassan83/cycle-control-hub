/**
 * Phase 1 mock operational data shared by all five portals, so the same booking,
 * order or work order shows up consistently across roles.
 * "Today" in this dataset is 2026-11-28.
 */
import type {
  Booking,
  GarageVehicle,
  InventoryUnit,
  NotificationItem,
  Order,
  PlatformUser,
  SessionUser,
  StockLevel,
  Supplier,
  Transaction,
  WorkOrder,
} from "@/types";
import { branches, motorcycles, rentalOffers } from "./catalog";
import { products } from "./shop";

export const MOCK_TODAY = "2026-11-28";

/* ----------------------------------------------------------- demo sessions */

export const demoUsers: Record<SessionUser["role"], SessionUser> = {
  super_admin: { id: "u_admin", name: "Avery Chen", email: "admin@cyclehub.example", role: "super_admin", avatarInitials: "AC" },
  business_owner: { id: "u_owner", name: "Dana Whitaker", email: "owner@ironhorizon.example", role: "business_owner", organizationId: "org_iron", branchIds: ["br_den", "br_las", "br_lax"], avatarInitials: "DW" },
  staff: { id: "u_staff", name: "Riley Moreno", email: "riley@ironhorizon.example", role: "staff", organizationId: "org_iron", branchIds: ["br_den"], avatarInitials: "RM" },
  mechanic: { id: "u_mech", name: "Sam Okoye", email: "sam@ironhorizon.example", role: "mechanic", organizationId: "org_iron", branchIds: ["br_den"], avatarInitials: "SO" },
  customer: { id: "u_cust", name: "Jordan Park", email: "jordan@example.com", role: "customer", avatarInitials: "JP" },
};

export const platformUsers: PlatformUser[] = [
  { id: "u_admin", name: "Avery Chen", email: "admin@cyclehub.example", role: "super_admin", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2024-12-01" },
  { id: "u_owner", name: "Dana Whitaker", email: "owner@ironhorizon.example", role: "business_owner", organizationId: "org_iron", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2025-03-14" },
  { id: "u_owner2", name: "Marcus Bell", email: "hello@blueridgerides.example", role: "business_owner", organizationId: "org_ridge", status: "active", lastActiveAt: "2026-11-27", joinedAt: "2025-08-02" },
  { id: "u_staff", name: "Riley Moreno", email: "riley@ironhorizon.example", role: "staff", organizationId: "org_iron", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2025-04-01" },
  { id: "u_staff2", name: "Nina Patel", email: "nina@ironhorizon.example", role: "staff", organizationId: "org_iron", status: "active", lastActiveAt: "2026-11-27", joinedAt: "2025-06-11" },
  { id: "u_staff3", name: "Owen Brooks", email: "owen@blueridgerides.example", role: "staff", organizationId: "org_ridge", status: "invited", lastActiveAt: "2026-11-20", joinedAt: "2026-11-20" },
  { id: "u_mech", name: "Sam Okoye", email: "sam@ironhorizon.example", role: "mechanic", organizationId: "org_iron", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2025-04-15" },
  { id: "u_mech2", name: "Theo Vance", email: "theo@ironhorizon.example", role: "mechanic", organizationId: "org_iron", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2025-09-02" },
  { id: "u_mech3", name: "Lena Fischer", email: "lena@blueridgerides.example", role: "mechanic", organizationId: "org_ridge", status: "active", lastActiveAt: "2026-11-26", joinedAt: "2025-08-20" },
  { id: "u_cust", name: "Jordan Park", email: "jordan@example.com", role: "customer", status: "active", lastActiveAt: "2026-11-28", joinedAt: "2025-05-09" },
  { id: "u_cust2", name: "Samira Khan", email: "samira@example.com", role: "customer", status: "active", lastActiveAt: "2026-11-26", joinedAt: "2025-07-22" },
  { id: "u_cust3", name: "Chris Dalton", email: "chris@example.com", role: "customer", status: "active", lastActiveAt: "2026-11-24", joinedAt: "2025-10-03" },
  { id: "u_cust4", name: "Maya Lopez", email: "maya@example.com", role: "customer", status: "blocked", lastActiveAt: "2026-10-02", joinedAt: "2025-11-14" },
  { id: "u_cust5", name: "Diego Martins", email: "diego@example.com", role: "customer", status: "active", lastActiveAt: "2026-11-27", joinedAt: "2026-01-18" },
];

/* --------------------------------------------------------------- inventory */

const unitStatuses: InventoryUnit["status"][] = ["available", "rented", "available", "reserved", "maintenance", "available", "rented"];

export const inventoryUnits: InventoryUnit[] = rentalOffers
  .filter((o) => branches.find((b) => b.id === o.branchId))
  .flatMap((offer, i) => {
    const branch = branches.find((b) => b.id === offer.branchId)!;
    const model = motorcycles.find((m) => m.id === offer.modelId)!;
    return [0, 1].map((n) => {
      const idx = i * 2 + n;
      const mileage = 2_000 + ((idx * 3_517) % 18_000);
      return {
        id: `un_${offer.modelId}_${offer.branchId}_${n}`,
        organizationId: branch.organizationId,
        branchId: branch.id,
        modelId: model.id,
        vinLast6: String(100_000 + ((idx * 7_919) % 899_999)).slice(0, 6),
        plate: `${branch.state}-${(4_200 + idx * 37).toString(36).toUpperCase()}`,
        purpose: n === 0 ? "rental" : "both",
        condition: "used",
        status: unitStatuses[idx % unitStatuses.length],
        mileage,
        nextServiceAtMi: Math.ceil(mileage / 6_000) * 6_000,
        color: model.color,
      } satisfies InventoryUnit;
    });
  });

/* ---------------------------------------------------------------- bookings */

export const bookings: Booking[] = [
  { id: "bk_1001", reference: "CH-R-1001", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust", customerName: "Jordan Park", modelId: "m_r1300gs", unitId: "un_m_r1300gs_br_den_0", start: "2026-11-28", end: "2026-12-02", status: "confirmed", insurance: "premium", addOnIds: ["ao_helmet", "ao_comms"], total: 1_191, deposit: 2_000, depositStatus: "held", licenseVerified: true },
  { id: "bk_1002", reference: "CH-R-1002", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust2", customerName: "Samira Khan", modelId: "m_tiger900", unitId: "un_m_tiger900_br_den_0", start: "2026-11-28", end: "2026-11-30", status: "confirmed", insurance: "basic", addOnIds: [], total: 416, deposit: 1_500, depositStatus: "held", licenseVerified: false },
  { id: "bk_1003", reference: "CH-R-1003", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust3", customerName: "Chris Dalton", modelId: "m_mt09", unitId: "un_m_mt09_br_den_1", start: "2026-11-24", end: "2026-11-28", status: "checked_out", insurance: "basic", addOnIds: ["ao_gps"], total: 704, deposit: 1_000, depositStatus: "held", licenseVerified: true },
  { id: "bk_1004", reference: "CH-R-1004", organizationId: "org_iron", branchId: "br_las", customerId: "u_cust5", customerName: "Diego Martins", modelId: "m_roadglide", unitId: "un_m_roadglide_br_las_0", start: "2026-11-26", end: "2026-12-03", status: "checked_out", insurance: "premium", addOnIds: ["ao_luggage", "ao_passenger"], total: 2_268, deposit: 2_000, depositStatus: "held", licenseVerified: true },
  { id: "bk_1005", reference: "CH-R-1005", organizationId: "org_iron", branchId: "br_lax", customerId: "u_cust", customerName: "Jordan Park", modelId: "m_multi_v4s", unitId: "un_m_multi_v4s_br_lax_0", start: "2026-12-18", end: "2026-12-22", status: "pending_payment", insurance: "premium", addOnIds: [], total: 1_232, deposit: 2_000, depositStatus: "none", licenseVerified: true },
  { id: "bk_1006", reference: "CH-R-1006", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust2", customerName: "Samira Khan", modelId: "m_scram1200", unitId: "un_m_scram1200_br_den_0", start: "2026-11-15", end: "2026-11-18", status: "completed", insurance: "basic", addOnIds: [], total: 594, deposit: 1_500, depositStatus: "released", licenseVerified: true },
  { id: "bk_1007", reference: "CH-R-1007", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust5", customerName: "Diego Martins", modelId: "m_690enduro", unitId: "un_m_690enduro_br_den_0", start: "2026-11-29", end: "2026-12-01", status: "confirmed", insurance: "basic", addOnIds: ["ao_jacket"], total: 390, deposit: 1_000, depositStatus: "held", licenseVerified: true },
  { id: "bk_1008", reference: "CH-R-1008", organizationId: "org_iron", branchId: "br_las", customerId: "u_cust3", customerName: "Chris Dalton", modelId: "m_goldwing", unitId: "un_m_goldwing_br_las_0", start: "2026-11-10", end: "2026-11-14", status: "completed", insurance: "premium", addOnIds: ["ao_passenger"], total: 1_350, deposit: 2_000, depositStatus: "captured", licenseVerified: true },
  { id: "bk_1009", reference: "CH-R-1009", organizationId: "org_ridge", branchId: "br_ash", customerId: "u_cust", customerName: "Jordan Park", modelId: "m_roadglide", unitId: "un_m_roadglide_br_ash_0", start: "2026-10-03", end: "2026-10-07", status: "completed", insurance: "basic", addOnIds: [], total: 1_032, deposit: 2_000, depositStatus: "released", licenseVerified: true },
  { id: "bk_1010", reference: "CH-R-1010", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust4", customerName: "Maya Lopez", modelId: "m_himalayan", unitId: "un_m_himalayan_br_den_0", start: "2026-11-20", end: "2026-11-22", status: "cancelled", insurance: "basic", addOnIds: [], total: 276, deposit: 1_000, depositStatus: "released", licenseVerified: false },
];

/* ------------------------------------------------------------------ orders */

const p = (id: string) => products.find((x) => x.id === id)!;
const line = (id: string, quantity = 1) => ({ productId: id, name: p(id).name, quantity, unitPrice: p(id).price });
const orderTotals = (items: ReturnType<typeof line>[], shipping: number) => {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const tax = Math.round(subtotal * 0.0825 * 100) / 100;
  return { subtotal, tax, shipping, total: Math.round((subtotal + tax + shipping) * 100) / 100 };
};

const rawOrders: Omit<Order, "subtotal" | "tax" | "shipping" | "total">[] = [
  { id: "or_5001", number: "CH-O-5001", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust", customerName: "Jordan Park", createdAt: "2026-11-27", status: "processing", fulfilment: "ship", items: [line("p_pads_gs", 2), line("p_oil_kit_gs")] },
  { id: "or_5002", number: "CH-O-5002", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust2", customerName: "Samira Khan", createdAt: "2026-11-27", status: "ready_for_pickup", fulfilment: "pickup", items: [line("p_helmet_modular"), line("p_gloves")] },
  { id: "or_5003", number: "CH-O-5003", organizationId: "org_iron", branchId: "br_lax", customerId: "u_cust3", customerName: "Chris Dalton", createdAt: "2026-11-26", status: "shipped", fulfilment: "ship", items: [line("p_exhaust_mt09")] },
  { id: "or_5004", number: "CH-O-5004", organizationId: "org_iron", branchId: "br_las", customerId: "u_cust5", customerName: "Diego Martins", createdAt: "2026-11-25", status: "delivered", fulfilment: "ship", items: [line("p_intercom"), line("p_tankbag")] },
  { id: "or_5005", number: "CH-O-5005", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust", customerName: "Jordan Park", createdAt: "2026-11-12", status: "delivered", fulfilment: "ship", items: [line("p_tire_adv")] },
  { id: "or_5006", number: "CH-O-5006", organizationId: "org_ridge", branchId: "br_ash", customerId: "u_cust2", customerName: "Samira Khan", createdAt: "2026-11-20", status: "partially_refunded", fulfilment: "ship", items: [line("p_jacket_adv"), line("p_boots")] },
  { id: "or_5007", number: "CH-O-5007", organizationId: "org_iron", branchId: "br_lax", customerId: "u_cust5", customerName: "Diego Martins", createdAt: "2026-11-28", status: "paid", fulfilment: "pickup", items: [line("p_aux_lights"), line("p_battery")] },
  { id: "or_5008", number: "CH-O-5008", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust4", customerName: "Maya Lopez", createdAt: "2026-11-05", status: "cancelled", fulfilment: "ship", items: [line("p_chain_kit")] },
];

export const orders: Order[] = rawOrders.map((o) => ({ ...o, ...orderTotals(o.items, o.fulfilment === "ship" ? 12.5 : 0) }));

/* ------------------------------------------------------------- work orders */

const standardChecklist = (results: WorkOrder["checklist"][number]["result"][]): WorkOrder["checklist"] =>
  ["Tires & pressures", "Brakes & fluid", "Chain & sprockets", "Lights & electrics", "Oil level & leaks", "Suspension & steering", "Controls & cables", "Test ride"].map(
    (label, i) => ({ label, result: results[i] ?? "pending" }),
  );

export const workOrders: WorkOrder[] = [
  { id: "wo_301", number: "CH-W-301", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust", customerName: "Jordan Park", vehicle: "2023 BMW R 1250 GS", mileage: 17_940, serviceIds: ["sv_minor", "sv_brakes"], complaint: "Due for service. Front brake lever feels soft.", status: "in_progress", priority: "normal", mechanicId: "u_mech", mechanicName: "Sam Okoye", scheduledFor: "2026-11-28", partsUsed: [{ productId: "p_oil_kit_gs", name: "Oil Service Kit (Boxer)", quantity: 1, unitCost: 52 }, { productId: "p_pads_gs", name: "Sintered Front Brake Pads", quantity: 2, unitCost: 34 }], laborHours: 2.5, laborRate: 120, notes: [{ author: "Sam Okoye", at: "2026-11-28T09:40", text: "Front pads at 1.5 mm. Replacing both calipers and bleeding the system." }], checklist: standardChecklist(["pass", "attention", "pass", "pass", "pass", "pass", "pass"]), photos: 4 },
  { id: "wo_302", number: "CH-W-302", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust3", customerName: "Chris Dalton", vehicle: "2023 Yamaha MT-09", mileage: 11_700, serviceIds: ["sv_ppi"], complaint: "Pre-purchase inspection before listing.", status: "inspecting", priority: "high", mechanicId: "u_mech", mechanicName: "Sam Okoye", scheduledFor: "2026-11-28", partsUsed: [], laborHours: 0.5, laborRate: 120, notes: [], checklist: standardChecklist(["pass", "pass", "attention"]), photos: 6 },
  { id: "wo_303", number: "CH-W-303", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust5", customerName: "Diego Martins", vehicle: "2024 KTM 690 Enduro R", mileage: 4_100, serviceIds: ["sv_accessory"], complaint: "Fit skid plate and aux lights.", status: "awaiting_parts", priority: "low", mechanicId: "u_mech", mechanicName: "Sam Okoye", scheduledFor: "2026-11-29", partsUsed: [], laborHours: 0, laborRate: 120, notes: [{ author: "Riley Moreno", at: "2026-11-27T16:10", text: "Skid plate on backorder from supplier, ETA Dec 3." }], checklist: standardChecklist([]), photos: 0 },
  { id: "wo_304", number: "CH-W-304", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust2", customerName: "Samira Khan", vehicle: "2024 Triumph Tiger 900 Rally Pro", mileage: 9_300, serviceIds: ["sv_tires"], complaint: "Rear tire worn, replace both.", status: "scheduled", priority: "normal", mechanicId: "u_mech2", mechanicName: "Theo Vance", scheduledFor: "2026-11-29", partsUsed: [], laborHours: 0, laborRate: 120, notes: [], checklist: standardChecklist([]), photos: 0 },
  { id: "wo_305", number: "CH-W-305", organizationId: "org_iron", branchId: "br_las", customerId: "u_cust5", customerName: "Diego Martins", vehicle: "Fleet · Road Glide (NV-3K1)", mileage: 15_220, serviceIds: ["sv_major"], complaint: "Fleet major service at 15k.", status: "quality_check", priority: "normal", mechanicId: "u_mech2", mechanicName: "Theo Vance", scheduledFor: "2026-11-27", partsUsed: [{ productId: "p_oil_kit_vtwin", name: "Oil Service Kit (Big Twin)", quantity: 1, unitCost: 46 }], laborHours: 4, laborRate: 120, notes: [], checklist: standardChecklist(["pass", "pass", "pass", "pass", "pass", "pass", "pass", "pending"]), photos: 3 },
  { id: "wo_306", number: "CH-W-306", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust", customerName: "Jordan Park", vehicle: "2023 BMW R 1250 GS", mileage: 11_820, serviceIds: ["sv_minor"], complaint: "6k service.", status: "completed", priority: "normal", mechanicId: "u_mech", mechanicName: "Sam Okoye", scheduledFor: "2026-06-14", partsUsed: [{ productId: "p_oil_kit_gs", name: "Oil Service Kit (Boxer)", quantity: 1, unitCost: 52 }], laborHours: 1.5, laborRate: 120, notes: [], checklist: standardChecklist(["pass", "pass", "pass", "pass", "pass", "pass", "pass", "pass"]), photos: 2 },
  { id: "wo_307", number: "CH-W-307", organizationId: "org_iron", branchId: "br_den", customerId: "u_cust3", customerName: "Chris Dalton", vehicle: "2021 Ducati Monster", mileage: 8_050, serviceIds: ["sv_diag"], complaint: "Intermittent warning light on cold start.", status: "requested", priority: "normal", scheduledFor: "2026-11-30", partsUsed: [], laborHours: 0, laborRate: 120, notes: [], checklist: standardChecklist([]), photos: 0 },
];

/* ------------------------------------------------------------ stock levels */

export const stockLevels: StockLevel[] = products.flatMap((prod, i) =>
  ["br_den", "br_las", "br_lax"].map((branchId, j) => {
    const base = prod.stock === "out_of_stock" ? 0 : prod.stock === "low_stock" ? 2 : prod.stock === "backorder" ? 0 : 6;
    const onHand = Math.max(0, base + ((i + j * 3) % 5) - 1);
    return { productId: prod.id, branchId, onHand, reserved: Math.min(onHand, (i + j) % 3), reorderPoint: prod.price > 500 ? 1 : 4 };
  }),
);

export const suppliers: Supplier[] = [
  { id: "sp_1", organizationId: "org_iron", name: "Summit Powersports Distribution", contact: "Kelly Grant", email: "orders@summitpsd.example", leadTimeDays: 3, openPOs: 2 },
  { id: "sp_2", organizationId: "org_iron", name: "Western Moto Supply", contact: "Raj Iyer", email: "raj@westernmoto.example", leadTimeDays: 5, openPOs: 1 },
  { id: "sp_3", organizationId: "org_iron", name: "Ironclad Direct", contact: "Hana Novak", email: "trade@ironclad.example", leadTimeDays: 10, openPOs: 1 },
  { id: "sp_4", organizationId: "org_iron", name: "OEM Parts Network", contact: "Dealer desk", email: "dealer@oemnet.example", leadTimeDays: 7, openPOs: 0 },
];

/* ------------------------------------------------------------ transactions */

export const transactions: Transaction[] = [
  { id: "tx_1", organizationId: "org_iron", type: "rental", reference: "CH-R-1001", amount: 1_191, fee: 95.28, status: "succeeded", createdAt: "2026-11-26" },
  { id: "tx_2", organizationId: "org_iron", type: "order", reference: "CH-O-5001", amount: 241.43, fee: 19.31, status: "succeeded", createdAt: "2026-11-27" },
  { id: "tx_3", organizationId: "org_iron", type: "order", reference: "CH-O-5002", amount: 734.03, fee: 58.72, status: "succeeded", createdAt: "2026-11-27" },
  { id: "tx_4", organizationId: "org_iron", type: "rental", reference: "CH-R-1004", amount: 2_268, fee: 181.44, status: "succeeded", createdAt: "2026-11-24" },
  { id: "tx_5", organizationId: "org_iron", type: "service", reference: "CH-W-306", amount: 284.6, fee: 22.77, status: "succeeded", createdAt: "2026-06-14" },
  { id: "tx_6", organizationId: "org_iron", type: "rental", reference: "CH-R-1005", amount: 1_232, fee: 98.56, status: "pending", createdAt: "2026-11-28" },
  { id: "tx_7", organizationId: "org_ridge", type: "refund", reference: "CH-O-5006", amount: -389, fee: 0, status: "refunded", createdAt: "2026-11-22" },
  { id: "tx_8", organizationId: "org_iron", type: "subscription", reference: "Pro plan · Nov", amount: 199, fee: 0, status: "succeeded", createdAt: "2026-11-01" },
  { id: "tx_9", organizationId: "org_iron", type: "payout", reference: "Payout · wk 47", amount: -18_420.5, fee: 0, status: "succeeded", createdAt: "2026-11-24" },
  { id: "tx_10", organizationId: "org_iron", type: "rental", reference: "CH-R-1010", amount: 276, fee: 0, status: "failed", createdAt: "2026-11-19" },
];

/* ----------------------------------------------------------- notifications */

export const notifications: NotificationItem[] = [
  { id: "n_1", title: "Pickup today: CH-R-1002", body: "Samira Khan · Tiger 900 Rally Pro · licence not yet verified.", at: "2026-11-28T08:05", read: false, kind: "booking" },
  { id: "n_2", title: "Low stock: Floating Brake Rotor", body: "Denver has 1 left (reorder point 1).", at: "2026-11-28T07:30", read: false, kind: "stock" },
  { id: "n_3", title: "Return due: CH-R-1003", body: "Chris Dalton · MT-09 · due back 18:00.", at: "2026-11-28T07:00", read: true, kind: "booking" },
  { id: "n_4", title: "Order ready: CH-O-5002", body: "Awaiting customer pickup at Denver.", at: "2026-11-27T17:45", read: true, kind: "order" },
  { id: "n_5", title: "Payout sent", body: "$18,420.50 transferred to your bank.", at: "2026-11-24T10:00", read: true, kind: "billing" },
];

/* ------------------------------------------------------------------ garage */

export const garage: GarageVehicle[] = [
  { id: "gv_1", customerId: "u_cust", nickname: "The Mule", make: "BMW", model: "R 1250 GS", year: 2023, mileage: 17_940, lastServiceAt: "2026-06-14", nextServiceDueMi: 18_000, healthScore: 78 },
  { id: "gv_2", customerId: "u_cust", nickname: "Weekend toy", make: "Yamaha", model: "MT-09", year: 2021, mileage: 6_420, lastServiceAt: "2026-04-02", nextServiceDueMi: 12_000, healthScore: 92 },
];
