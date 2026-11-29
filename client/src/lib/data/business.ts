import "server-only";
import { api, apiAll, apiOrNull, apiPage } from "@/lib/api/client";
import { dollars, day, refId, refObj } from "@/lib/api/mappers";

/**
 * Data access for the Business Owner portal. Every call hits `/org/*`; the API resolves the
 * organization from the signed-in owner's membership, so no scope is passed. Money is converted
 * from integer cents to dollars here (the UI formats dollars).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

const bike = (m: Raw | null) => (m ? `${m.make} ${m.model}` : "");
const full = (path: string, query?: Record<string, string | number | boolean | undefined>) => apiAll<Raw>(path, { query });
const optNum = (v: unknown) => (typeof v === "number" ? dollars(v) : 0);

/* ----------------------------------------------------------------- org */

export interface OrgProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  status: string;
  planCode: string;
  stripeConnectStatus: string;
  commissionBps: number;
  address: { line1: string; line2: string; city: string; state: string; postalCode: string };
}

export async function getOrg(): Promise<OrgProfile> {
  const o = await api<Raw>("/org");
  const a = o.address ?? {};
  return {
    id: refId(o),
    name: o.name ?? "",
    email: o.email ?? "",
    phone: o.phone ?? "",
    website: o.website ?? "",
    description: o.description ?? "",
    status: o.status ?? "pending",
    planCode: o.planCode ?? "starter",
    stripeConnectStatus: o.stripeConnectStatus ?? "not_started",
    commissionBps: o.commissionBps ?? 0,
    address: { line1: a.line1 ?? "", line2: a.line2 ?? "", city: a.city ?? "", state: a.state ?? "", postalCode: a.postalCode ?? "" },
  };
}

/* ------------------------------------------------------------ branches */

export interface BranchView {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  hours: string;
  active: boolean;
  minAge: number;
  mileageLimitPerDay: number;
  overagePerMile: number;
  pickupTimes: string[];
  staffCount: number;
  fleetCount: number;
}

export async function getBranchViews(): Promise<BranchView[]> {
  const [branches, members, stats] = await Promise.all([api<Raw[]>("/org/branches"), api<Raw[]>("/org/members"), api<Raw[]>("/org/analytics/branches")]);
  return branches.map((b) => ({
    id: refId(b),
    name: b.name,
    city: b.city ?? "",
    state: b.state ?? "",
    address: b.address ?? "",
    phone: b.phone ?? "",
    hours: b.hours ?? "",
    active: b.active !== false,
    minAge: b.rentalRules?.minAge ?? 21,
    mileageLimitPerDay: b.rentalRules?.mileageLimitPerDay ?? 250,
    overagePerMile: dollars(b.rentalRules?.overagePerMileCents),
    pickupTimes: b.rentalRules?.pickupTimes ?? [],
    staffCount: members.filter((m) => (m.branchIds ?? []).map(refId).includes(refId(b)) && m.status === "active").length,
    fleetCount: stats.find((s) => s.branchId === refId(b))?.fleetSize ?? 0,
  }));
}

/** Plain branch options for filters and forms. */
export async function getBranchOptions() {
  const branches = await api<Raw[]>("/org/branches");
  return branches.map((b) => ({ value: refId(b), label: b.city || b.name, name: b.name as string }));
}

/* ----------------------------------------------------------- analytics */

export interface MonthPoint {
  month: string;
  rentals: number;
  orders: number;
  services: number;
  total: number;
}

export async function getOverview() {
  const o = await api<Raw>("/org/analytics/overview");
  return {
    months: (o.revenueByMonth ?? []).map((m: Raw): MonthPoint => ({ month: m.month, rentals: dollars(m.rentals), orders: dollars(m.orders), services: dollars(m.services), total: dollars(m.total) })) as MonthPoint[],
    utilisationPct: o.fleetUtilization?.percent ?? 0,
    utilisationWindow: o.fleetUtilization?.windowDays ?? 30,
    bookingsByStatus: (o.bookingsByStatus ?? {}) as Record<string, number>,
    topModels: (o.topModels ?? []) as { name: string; bookings: number }[],
    lowStockCount: o.lowStockCount ?? 0,
    upcomingPickups: o.upcomingPickups ?? 0,
    openWorkOrders: (o.openWorkOrdersByStatus ?? {}) as Record<string, number>,
    rating: o.averageRating ?? { average: 0, count: 0 },
  };
}

export async function getBranchStats() {
  const rows = await api<Raw[]>("/org/analytics/branches");
  return rows.map((b) => ({
    id: b.branchId as string,
    city: (b.city ?? b.name) as string,
    revenue: dollars(b.revenueLast30Days?.total),
    rentals: dollars(b.revenueLast30Days?.rentals),
    orders: dollars(b.revenueLast30Days?.orders),
    services: dollars(b.revenueLast30Days?.services),
    fleetSize: (b.fleetSize ?? 0) as number,
    utilisation: (b.utilizationPercent ?? 0) as number,
  }));
}

export async function getTodayActivity() {
  const t = await api<Raw>("/org/bookings/today");
  const row = (b: Raw) => ({ id: refId(b), reference: b.reference as string, customerName: (refObj<Raw>(b.customerId)?.name ?? "") as string, bike: bike(refObj(b.modelId)), licenseVerified: !!b.licenseVerified, status: b.status as string });
  return { date: (t.date ?? "") as string, pickups: ((t.pickups ?? []) as Raw[]).map(row), returns: ((t.returns ?? []) as Raw[]).map(row) };
}

/** Average rental length per start month, from real bookings. */
export async function getRentalLengths() {
  const rows = await full("/org/bookings");
  const live = rows.filter((b) => !["cancelled", "expired", "pending_payment"].includes(b.status));
  const byMonth = new Map<string, { days: number; n: number }>();
  for (const b of live) {
    const k = day(b.start).slice(0, 7);
    const cur = byMonth.get(k) ?? { days: 0, n: 0 };
    cur.days += b.pricing?.days ?? 0;
    cur.n += 1;
    byMonth.set(k, cur);
  }
  return [...byMonth.entries()].sort().map(([month, v]) => ({ month, days: Number((v.days / Math.max(v.n, 1)).toFixed(1)) }));
}

/** Completed work orders per completion month, from real work orders. */
export async function getServiceThroughput() {
  const rows = await full("/org/work-orders", { status: "completed" });
  const byMonth = new Map<string, { n: number; turnaround: number }>();
  for (const w of rows) {
    const done = w.completedAt ?? w.updatedAt;
    const k = day(done).slice(0, 7);
    const cur = byMonth.get(k) ?? { n: 0, turnaround: 0 };
    cur.n += 1;
    cur.turnaround += Math.max(0, (new Date(done).getTime() - new Date(w.createdAt).getTime()) / 86_400_000);
    byMonth.set(k, cur);
  }
  return [...byMonth.entries()].sort().map(([month, v]) => ({ month, completed: v.n, avgTurnaroundDays: v.n ? v.turnaround / v.n : 0 }));
}

/* --------------------------------------------------------------- fleet */

export interface UnitRow {
  id: string;
  model: string;
  vinLast6: string;
  plate: string;
  branchId: string;
  branchName: string;
  purpose: string;
  status: string;
  mileage: number;
  nextServiceAtMi: number;
}

export async function getFleet(): Promise<UnitRow[]> {
  const [units, branches] = await Promise.all([full("/org/inventory"), getBranchOptions()]);
  return units.map((u) => ({
    id: refId(u),
    model: bike(refObj(u.modelId)) || "Unknown model",
    vinLast6: String(u.vin ?? "").slice(-6),
    plate: u.plate ?? "",
    branchId: refId(u.branchId),
    branchName: branches.find((b) => b.value === refId(u.branchId))?.label ?? "",
    purpose: u.purpose,
    status: u.status,
    mileage: u.mileage ?? 0,
    nextServiceAtMi: u.nextServiceAtMi ?? 0,
  }));
}

export async function getUnitDetail(id: string) {
  const u = await apiOrNull<Raw>(`/org/inventory/${id}`);
  if (!u) return null;
  const [branches, bookings, history] = await Promise.all([
    getBranchOptions(),
    full("/org/bookings"),
    apiPage<Raw>("/org/service-history", { query: { unitId: id, limit: 20 } }).then((p) => p.data).catch(() => [] as Raw[]),
  ]);
  const model = refObj<Raw>(u.modelId);
  return {
    unit: {
      id: refId(u),
      name: bike(model) || "Unit",
      year: model?.year as number | undefined,
      category: (model?.category ?? "") as string,
      vin: u.vin as string,
      plate: (u.plate ?? "") as string,
      color: (u.color ?? "") as string,
      branchId: refId(u.branchId),
      branchName: branches.find((b) => b.value === refId(u.branchId))?.name ?? "",
      purpose: u.purpose as string,
      condition: u.condition as string,
      status: u.status as string,
      mileage: (u.mileage ?? 0) as number,
      nextServiceAtMi: (u.nextServiceAtMi ?? 0) as number,
      notes: (u.notes ?? "") as string,
    },
    upcoming: bookings
      .filter((b) => refId(b.unitId) === id && ["pending_payment", "confirmed", "checked_out"].includes(b.status))
      .map((b) => ({ id: refId(b), reference: b.reference as string, customerName: (refObj<Raw>(b.customerId)?.name ?? "") as string, start: day(b.start), end: day(b.end), status: b.status as string })),
    history: history.map((w) => ({ id: refId(w), number: (w.number ?? "") as string, complaint: (w.complaint ?? w.summary ?? "") as string, status: (w.status ?? "completed") as string, date: day(w.completedAt ?? w.scheduledFor ?? w.createdAt), total: dollars(w.total) })),
  };
}

/** Public catalog models for the "add unit" form (cached). */
export async function getModelOptions() {
  const models = await apiAll<Raw>("/catalog/models", { auth: false, revalidate: 60 }, 500);
  return models.map((m) => ({ value: refId(m), label: `${m.year} ${m.make} ${m.model}` }));
}

/* ------------------------------------------------------------ listings */

export interface ListingRow {
  id: string;
  title: string;
  vinLast6: string;
  branchName: string;
  condition: string;
  status: string;
  price: number;
  msrp?: number;
  daysListed: number;
}

export async function getListings(): Promise<ListingRow[]> {
  const [rows, branches] = await Promise.all([full("/org/listings"), getBranchOptions()]);
  const now = Date.now();
  return rows.map((l) => {
    const m = refObj<Raw>(l.modelId);
    const since = new Date(l.listedAt ?? l.createdAt).getTime();
    return {
      id: refId(l),
      title: m ? `${m.year} ${m.make} ${m.model}` : "Listing",
      vinLast6: l.vinLast6 ?? "",
      branchName: branches.find((b) => b.value === refId(l.branchId))?.label ?? "",
      condition: l.condition,
      status: l.status,
      price: dollars(l.price),
      msrp: l.msrp ? dollars(l.msrp) : undefined,
      daysListed: Math.max(0, Math.round((now - since) / 86_400_000)),
    };
  });
}

/** Units that can still be listed: not rental-only, not sold/retired, no open listing. */
export async function getSellableUnits() {
  const [units, listings, branches] = await Promise.all([full("/org/inventory"), full("/org/listings"), getBranchOptions()]);
  const open = new Set(listings.filter((l) => ["draft", "active", "reserved"].includes(l.status)).map((l) => String(l.unitId)));
  return units
    .filter((u) => u.purpose !== "rental" && !["sold", "retired"].includes(u.status) && !open.has(refId(u)))
    .map((u) => ({ value: refId(u), label: `${bike(refObj(u.modelId))} · ${u.plate || String(u.vin).slice(-6)} · ${branches.find((b) => b.value === refId(u.branchId))?.label ?? ""}` }));
}

/* ------------------------------------------------------------- rentals */

export interface BookingRow {
  id: string;
  reference: string;
  customerName: string;
  bike: string;
  branchId: string;
  branchName: string;
  start: string;
  end: string;
  status: string;
  depositStatus: string;
  deposit: number;
  licenseVerified: boolean;
  total: number;
  insurance: string;
  notes: string;
}

export async function getBookingRows(): Promise<BookingRow[]> {
  const [rows, branches] = await Promise.all([full("/org/bookings"), getBranchOptions()]);
  return rows
    .map((b) => ({
      id: refId(b),
      reference: b.reference as string,
      customerName: (refObj<Raw>(b.customerId)?.name ?? "") as string,
      bike: bike(refObj(b.modelId)),
      branchId: refId(b.branchId),
      branchName: branches.find((x) => x.value === refId(b.branchId))?.name ?? "",
      start: day(b.start),
      end: day(b.end),
      status: b.status === "expired" ? "cancelled" : (b.status as string),
      depositStatus: b.depositStatus === "failed" ? "none" : ((b.depositStatus ?? "none") as string),
      deposit: dollars(b.deposit),
      licenseVerified: !!b.licenseVerified,
      total: dollars(b.pricing?.total),
      insurance: (b.insurance ?? "basic") as string,
      notes: (b.notes ?? "") as string,
    }))
    .sort((a, b) => b.start.localeCompare(a.start));
}

export async function getCalendar(from: string, to: string) {
  const [units, bookings, branches] = await Promise.all([full("/org/inventory"), full("/org/bookings", { from, to }), getBranchOptions()]);
  return {
    branches: branches.map((b) => ({ value: b.value, label: b.name })),
    units: units
      .filter((u) => u.purpose !== "sale" && !["sold", "retired"].includes(u.status))
      .map((u) => ({ id: refId(u), label: bike(refObj(u.modelId)), plate: `${u.plate || String(u.vin).slice(-6)} · ${branches.find((b) => b.value === refId(u.branchId))?.label ?? ""}`, branchId: refId(u.branchId), status: u.status as string }))
      .sort((a, b) => a.branchId.localeCompare(b.branchId) || a.label.localeCompare(b.label)),
    bookings: bookings
      .filter((b) => ["pending_payment", "confirmed", "checked_out"].includes(b.status))
      .map((b) => ({ unitId: refId(b.unitId), start: day(b.start), end: day(b.end), reference: b.reference as string, customerName: (refObj<Raw>(b.customerId)?.name ?? "") as string })),
  };
}

export interface RateRow {
  id: string;
  model: string;
  branchName: string;
  dailyRate: number;
  weeklyRate: number;
  deposit: number;
  mileageLimitPerDay: number;
  overagePerMile: number;
  active: boolean;
  seasonal: { from: string; to: string; multiplier: number }[];
}
export interface ExtraRow {
  id: string;
  kind: "addon" | "insurance";
  code: string;
  tier: string;
  name: string;
  description: string;
  pricePerDay: number;
  deductible: number;
  active: boolean;
}

export async function getRates() {
  const [rates, extras, branches, models] = await Promise.all([full("/org/rental-rates"), api<Raw[]>("/org/rental-extras"), getBranchOptions(), getModelOptions()]);
  return {
    rates: rates.map(
      (r): RateRow => ({
        id: refId(r),
        model: bike(refObj(r.modelId)),
        branchName: refObj<Raw>(r.branchId)?.city ?? "",
        dailyRate: dollars(r.dailyRate),
        weeklyRate: dollars(r.weeklyRate),
        deposit: dollars(r.deposit),
        mileageLimitPerDay: r.mileageLimitPerDay ?? 0,
        overagePerMile: dollars(r.overagePerMile),
        active: r.active !== false,
        seasonal: (r.seasonal ?? []).map((s: Raw) => ({ from: s.from, to: s.to, multiplier: s.multiplier })),
      }),
    ),
    extras: extras.map(
      (e): ExtraRow => ({ id: refId(e), kind: e.kind, code: e.code ?? "", tier: e.tier ?? "", name: e.name, description: e.description ?? "", pricePerDay: dollars(e.pricePerDay), deductible: optNum(e.deductible), active: e.active !== false }),
    ),
    branches,
    models,
  };
}

/* ------------------------------------------------------- parts & stock */

export interface StockRow {
  key: string;
  id: string;
  productId: string;
  name: string;
  sku: string;
  branchId: string;
  branchName: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

export async function getStock() {
  const [rows, branches, products] = await Promise.all([full("/org/stock"), getBranchOptions(), full("/org/products")]);
  return {
    rows: rows.map(
      (s): StockRow => ({
        key: refId(s),
        id: refId(s),
        productId: refId(s.productId),
        name: refObj<Raw>(s.productId)?.name ?? "",
        sku: refObj<Raw>(s.productId)?.sku ?? "",
        branchId: refId(s.branchId),
        branchName: refObj<Raw>(s.branchId)?.city ?? "",
        onHand: s.onHand ?? 0,
        reserved: s.reserved ?? 0,
        reorderPoint: s.reorderPoint ?? 0,
      }),
    ),
    branches: branches.map((b) => ({ value: b.value, label: b.label })),
    products: products.map((p) => ({ value: refId(p), label: p.name as string, cost: dollars(p.cost ?? Math.round((p.price ?? 0) * 0.6)) })),
  };
}

export async function getLowStock() {
  const rows = await full("/org/stock", { low: true });
  return rows.map((s) => ({ key: refId(s), name: (refObj<Raw>(s.productId)?.name ?? "") as string, city: (refObj<Raw>(s.branchId)?.city ?? "") as string, available: (s.onHand ?? 0) - (s.reserved ?? 0) }));
}

export interface PoRow {
  id: string;
  number: string;
  supplierName: string;
  itemsSummary: string;
  total: number;
  status: string;
  eta: string;
  lines: { productId: string; name: string; quantity: number }[];
}
export interface SupplierRow {
  id: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  leadTimeDays: number;
  openPOs: number;
}

export async function getSuppliersView() {
  const [suppliers, pos, products, branches] = await Promise.all([full("/org/suppliers"), full("/org/purchase-orders"), getStock().then((s) => s.products), getBranchOptions()]);
  return {
    suppliers: suppliers.map((s): SupplierRow => ({ id: refId(s), name: s.name, contact: s.contact ?? "", email: s.email ?? "", phone: s.phone ?? "", leadTimeDays: s.leadTimeDays ?? 0, openPOs: s.openPOs ?? 0 })),
    pos: pos.map((p): PoRow => {
      const lines = (p.lines ?? []) as Raw[];
      return {
        id: refId(p),
        number: p.number ?? "",
        supplierName: refObj<Raw>(p.supplierId)?.name ?? suppliers.find((s) => refId(s) === refId(p.supplierId))?.name ?? "Supplier",
        itemsSummary: lines.map((l) => `${l.quantity} x ${l.name ?? products.find((x) => x.value === refId(l.productId))?.label ?? ""}`).join(", "),
        total: dollars(p.total ?? lines.reduce((s, l) => s + l.quantity * l.unitCost, 0)),
        status: p.status,
        eta: day(p.expectedAt),
        lines: lines.map((l) => ({ productId: refId(l.productId), name: l.name ?? "", quantity: l.quantity })),
      };
    }),
    products,
    branches: branches.map((b) => ({ value: b.value, label: b.label })),
  };
}

/* --------------------------------------------------------- maintenance */

export interface WoRow {
  id: string;
  number: string;
  vehicle: string;
  customerName: string;
  branchName: string;
  complaint: string;
  status: string;
  priority: "low" | "normal" | "high";
  mechanicId?: string;
  scheduledFor: string;
  partsUsed: { name: string; quantity: number; unitCost: number }[];
  laborHours: number;
  laborRate: number;
  checklist: { label: string; result: string }[];
}

export async function getMaintenance() {
  const [rows, members, branches] = await Promise.all([full("/org/work-orders"), api<Raw[]>("/org/members"), getBranchOptions()]);
  const mechanics = members.filter((m) => m.role === "mechanic" && m.status === "active").map((m) => ({ value: refId(m.userId), label: (refObj<Raw>(m.userId)?.name ?? "Mechanic") as string }));
  return {
    mechanics,
    rows: rows.map(
      (w): WoRow => ({
        id: refId(w),
        number: w.number,
        vehicle: w.vehicle ?? "",
        customerName: refObj<Raw>(w.customerId)?.name ?? (w.unitId ? "Fleet unit" : ""),
        branchName: refObj<Raw>(w.branchId)?.name ?? branches.find((b) => b.value === refId(w.branchId))?.name ?? "",
        complaint: w.complaint ?? "",
        status: w.status,
        priority: w.priority ?? "normal",
        mechanicId: w.mechanicId ? refId(w.mechanicId) : undefined,
        scheduledFor: day(w.scheduledFor ?? w.createdAt),
        partsUsed: (w.partsUsed ?? []).map((p: Raw) => ({ name: p.name, quantity: p.quantity, unitCost: dollars(p.unitPrice ?? p.unitCost) })),
        laborHours: w.laborHours ?? 0,
        laborRate: dollars(w.laborRate),
        checklist: w.checklist ?? [],
      }),
    ),
    branches: branches.map((b) => ({ value: b.value, label: b.name })),
  };
}

/* -------------------------------------------------------------- orders */

export interface OrderRow {
  id: string;
  number: string;
  customerName: string;
  branchId: string;
  branchName: string;
  createdAt: string;
  fulfilment: "ship" | "pickup";
  status: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  refunded: number;
}

export async function getOrderRows() {
  const [rows, branches] = await Promise.all([full("/org/orders"), getBranchOptions()]);
  return {
    branches: branches.map((b) => ({ value: b.value, label: b.label })),
    rows: rows
      .map(
        (o): OrderRow => ({
          id: refId(o),
          number: o.number,
          customerName: refObj<Raw>(o.customerId)?.name ?? "",
          branchId: refId(o.branchId),
          branchName: refObj<Raw>(o.branchId)?.city ?? "",
          createdAt: o.createdAt,
          fulfilment: o.fulfilment ?? "ship",
          status: o.status === "expired" ? "cancelled" : o.status,
          items: (o.items ?? []).map((i: Raw) => ({ name: i.name, quantity: i.quantity, unitPrice: dollars(i.unitPrice) })),
          subtotal: dollars(o.subtotal),
          tax: dollars(o.tax),
          shipping: dollars(o.shipping),
          total: dollars(o.total),
          refunded: dollars(o.refundedTotal),
        }),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export async function getRecentOrders(limit = 5) {
  const p = await apiPage<Raw>("/org/orders", { query: { limit, sort: "-createdAt" } });
  return p.data.map((o) => ({ id: refId(o), number: o.number as string, customerName: (refObj<Raw>(o.customerId)?.name ?? "") as string, status: o.status as string, total: dollars(o.total) }));
}

export async function getOrdersToFulfil() {
  const rows = await full("/org/orders");
  return rows.filter((o) => ["paid", "processing", "ready_for_pickup"].includes(o.status)).length;
}

/* ------------------------------------------------------------- finance */

export async function getFinance() {
  const [account, payouts, txs, invoices] = await Promise.all([
    api<Raw>("/org/payouts/account"),
    apiAll<Raw>("/org/payouts", {}, 200),
    apiAll<Raw>("/org/transactions", {}, 300),
    apiAll<Raw>("/org/invoices", {}, 200),
  ]);
  const paid = (account.totals?.paid?.net ?? 0) as number;
  const owed = ((account.totals?.pending?.net ?? 0) + (account.totals?.skipped?.net ?? 0) + (account.totals?.failed?.net ?? 0)) as number;
  return {
    account: { connected: !!account.connected, status: (account.stripeConnectStatus ?? "not_started") as string, commissionBps: (account.commissionBps ?? 0) as number, paid: dollars(paid), pending: dollars(owed) },
    payouts: payouts.map((p) => ({ id: String(p.id), reference: String(p.paymentId ?? p.id).slice(-8).toUpperCase(), amount: dollars(p.net), gross: dollars(p.gross), fee: dollars(p.fee), status: (p.status ?? "pending") as string, date: day(p.paidAt ?? p.createdAt) })),
    transactions: txs.map((t) => ({ id: String(t.id), type: t.type as string, reference: t.reference as string, amount: dollars(t.amount), fee: dollars(t.fee), status: t.status as string, createdAt: t.createdAt as string })),
    invoices: invoices.map((i) => ({ id: refId(i), number: i.number as string, description: ((i.lines ?? [])[0]?.description ?? i.source ?? "") as string, amount: dollars(i.total), issuedAt: i.issuedAt as string, status: i.status as string, source: i.source as string })),
  };
}

/* -------------------------------------------------------- subscription */

export async function getSubscriptionView() {
  const [plans, sub, org, branches, members, units, finance] = await Promise.all([
    api<Raw[]>("/plans", { query: { audience: "business" }, auth: false, revalidate: 60 }),
    api<Raw>("/org/subscription"),
    getOrg(),
    api<Raw[]>("/org/branches"),
    api<Raw[]>("/org/members"),
    apiPage<Raw>("/org/inventory", { query: { limit: 1 } }),
    getFinance().then((f) => f.invoices.filter((i) => i.source === "subscription")),
  ]);
  const s = sub.subscription as Raw | null;
  return {
    plans: plans.map((p) => ({ id: p.code as string, name: p.name as string, priceMonthly: dollars(p.priceMonthly), priceYearly: dollars(p.priceYearly), tagline: (p.tagline ?? "") as string, features: (p.features ?? []) as string[], commissionBps: (p.commissionBps ?? 0) as number })),
    currentPlanCode: (s?.planCode ?? org.planCode) as string,
    hasSubscription: !!s,
    status: (s?.status ?? "") as string,
    interval: (s?.interval ?? "month") as string,
    renewsOn: s?.currentPeriodEnd ? day(s.currentPeriodEnd) : "",
    usage: { branches: branches.filter((b) => b.active !== false).length, staff: members.filter((m) => m.status === "active").length, units: units.meta.total },
    billing: finance,
  };
}

/* ---------------------------------------------------------------- team */

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  branchIds: string[];
  branchNames: string[];
  lastActiveAt: string;
}

export async function getTeam() {
  const [members, branches] = await Promise.all([api<Raw[]>("/org/members"), getBranchOptions()]);
  return {
    branches: branches.map((b) => ({ value: b.value, label: b.label })),
    members: members.map((m): MemberRow => {
      const u = refObj<Raw>(m.userId);
      const ids = (m.branchIds ?? []).map(refId) as string[];
      return {
        id: refId(m),
        name: u?.name ?? "",
        email: u?.email ?? "",
        role: m.role,
        status: m.status === "disabled" ? "blocked" : u?.status === "invited" ? "invited" : "active",
        branchIds: ids,
        branchNames: ids.map((id) => branches.find((b) => b.value === id)?.label ?? ""),
        lastActiveAt: u?.lastActiveAt ?? "",
      };
    }),
  };
}

/* ------------------------------------------------------------- reviews */

export async function getOrgSettings() {
  return getOrg();
}
