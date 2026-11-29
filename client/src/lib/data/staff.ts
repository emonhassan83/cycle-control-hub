import "server-only";
import { api, apiAll, apiOrNull, apiPage } from "@/lib/api/client";
import { dollars, day, refId, refObj, toBooking, toOrder } from "@/lib/api/mappers";
import type { Booking, Order, UnitStatus } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

/** Today's calendar day (UTC), the same day the API uses for its "today" board. */
export const todayIso = () => new Date().toISOString().slice(0, 10);

/** Branch id → display name (public, cached). Staff scope is enforced by the API itself. */
export async function getBranchNames(): Promise<Record<string, string>> {
  try {
    const rows = await api<Raw[]>("/branches", { auth: false, revalidate: 60 });
    return Object.fromEntries(rows.map((b) => [refId(b), String(b.name ?? "")]));
  } catch {
    return {};
  }
}

const modelLabel = (m: Raw | null, withYear = false) => (m ? `${withYear && m.year ? `${m.year} ` : ""}${m.make} ${m.model}` : "Motorcycle");

/* ------------------------------------------------------------- bookings */

export interface StaffBooking extends Booking {
  bike: string;
  plate: string;
  pickupTime: string;
  returnTime: string;
  customerEmail: string;
  customerPhone: string;
}

export function toStaffBooking(raw: Raw): StaffBooking {
  const customer = refObj<Raw>(raw.customerId);
  const unit = refObj<Raw>(raw.unitId);
  return {
    ...toBooking(raw),
    bike: modelLabel(refObj<Raw>(raw.modelId), true),
    plate: unit?.plate ?? "",
    pickupTime: raw.pickupTime ?? "",
    returnTime: raw.returnTime ?? "",
    customerEmail: customer?.email ?? "",
    customerPhone: customer?.phone ?? "",
  };
}

export interface TodayBoard {
  date: string;
  pickups: StaffBooking[];
  returns: StaffBooking[];
  overdue: StaffBooking[];
  counts: { todayPickups: number; todayReturns: number; ordersToFulfil: number; lowStockItems: number; openWorkOrders: number };
  readyOrders: Order[];
}

export async function getTodayBoard(): Promise<TodayBoard> {
  const [board, counts, ready] = await Promise.all([
    api<{ date: string; pickups: Raw[]; returns: Raw[]; overdue: Raw[] }>("/org/bookings/today"),
    api<TodayBoard["counts"]>("/org/analytics/staff"),
    apiPage<Raw>("/org/orders", { query: { status: "ready_for_pickup", limit: 20 } }),
  ]);
  return {
    date: board.date,
    pickups: board.pickups.map(toStaffBooking),
    returns: board.returns.map(toStaffBooking),
    overdue: board.overdue.map(toStaffBooking),
    counts,
    readyOrders: ready.data.map(toOrder),
  };
}

/** Bookings in the staff member's branches (the API scopes the list). Newest start first. */
export async function getStaffBookings(): Promise<StaffBooking[]> {
  return (await apiAll<Raw>("/org/bookings", { query: { sort: "-start" } })).map(toStaffBooking);
}

export interface BookingDetail {
  booking: StaffBooking;
  branchName: string;
  customer: { name: string; email: string; phone: string; licence: { number: string; state: string; expiresAt: string; verifiedAt: string | null } | null };
  unit: { id: string; plate: string; vinLast6: string; mileage: number; status: UnitStatus } | null;
  addOns: { name: string; pricePerDay: number }[];
  pricing: { days: number; total: number; mileageLimit: number; overagePerMile: number };
  agreementAcceptedAt: string | null;
  notes: string;
  cancelReason: string;
  /** Odometer recorded at handover (return settlement baseline). */
  checkout: { at: string; odometer: number; fuelPercent: number; notes: string } | null;
  returned: { milesDriven: number; extraMiles: number; overageCharge: number; damageCharge: number; damageNotes: string } | null;
}

/** Resolves a booking reference to its id through the list's `q` search (routes use the id). */
async function resolveBookingId(ref: string): Promise<string | null> {
  const page = await apiPage<Raw>("/org/bookings", { query: { q: ref, limit: 10 } });
  return page.data.find((b) => b.reference === ref)?.id ? String(page.data.find((b) => b.reference === ref)!.id) : null;
}

/** Full booking for a reference, or null when it does not exist in the caller's branches. */
export async function getBookingDetail(ref: string): Promise<BookingDetail | null> {
  const id = await resolveBookingId(ref);
  if (!id) return null;
  const raw = await apiOrNull<Raw>(`/org/bookings/${id}`);
  if (!raw) return null;

  const customer = refObj<Raw>(raw.customerId) ?? {};
  const unit = refObj<Raw>(raw.unitId);
  const licence = customer.licence?.number
    ? { number: customer.licence.number, state: customer.licence.state ?? "", expiresAt: day(customer.licence.expiresAt), verifiedAt: customer.licence.verifiedAt ?? null }
    : null;
  const booking = toStaffBooking({ ...raw, unitId: unit });
  return {
    booking,
    branchName: refObj<Raw>(raw.branchId)?.name ?? "",
    customer: { name: customer.name ?? "", email: customer.email ?? "", phone: customer.phone ?? "", licence },
    unit: unit ? { id: refId(unit), plate: unit.plate ?? "", vinLast6: String(unit.vin ?? "").slice(-6), mileage: unit.mileage ?? 0, status: unit.status } : null,
    addOns: (raw.addOns ?? []).map((a: Raw) => ({ name: a.name, pricePerDay: dollars(a.pricePerDay) })),
    pricing: {
      days: raw.pricing?.days ?? 1,
      total: dollars(raw.pricing?.total),
      mileageLimit: raw.pricing?.mileageLimit ?? 0,
      overagePerMile: dollars(raw.pricing?.overagePerMile),
    },
    agreementAcceptedAt: raw.agreement?.acceptedAt ?? null,
    notes: raw.notes ?? "",
    cancelReason: raw.cancelReason ?? "",
    checkout: raw.checkout ? { at: raw.checkout.at, odometer: raw.checkout.odometer ?? 0, fuelPercent: raw.checkout.fuelPercent ?? 0, notes: raw.checkout.notes ?? "" } : null,
    returned: raw.return
      ? {
          milesDriven: raw.return.milesDriven ?? 0,
          extraMiles: raw.return.extraMiles ?? 0,
          overageCharge: dollars(raw.return.overageCharge),
          damageCharge: dollars(raw.return.damageCharge),
          damageNotes: raw.return.damageNotes ?? "",
        }
      : null,
  };
}

/* ------------------------------------------------------------ customers */

export interface StaffCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  bookings: number;
  orders: number;
  spend: number;
  lastActivity: string;
  history: { kind: "Booking" | "Order"; ref: string; date: string; status: string; total: number }[];
}

/**
 * There is no customers endpoint for staff. The list is derived from the bookings and orders
 * the API returns for the staff member's branches (unique customers with counts).
 */
export async function getStaffCustomers(): Promise<StaffCustomer[]> {
  const [bookings, orders] = await Promise.all([getStaffBookings(), apiAll<Raw>("/org/orders").then((r) => r.map(toOrder))]);
  const map = new Map<string, StaffCustomer>();
  const ensure = (id: string, name: string, email = "", phone = "") => {
    let row = map.get(id);
    if (!row) {
      row = { id, name, email, phone, bookings: 0, orders: 0, spend: 0, lastActivity: "0000-00-00", history: [] };
      map.set(id, row);
    }
    return row;
  };
  for (const b of bookings) {
    const r = ensure(b.customerId, b.customerName, b.customerEmail, b.customerPhone);
    r.bookings += 1;
    if (b.status !== "cancelled") r.spend += b.total;
    if (b.start > r.lastActivity) r.lastActivity = b.start;
    r.history.push({ kind: "Booking", ref: b.reference, date: b.start, status: b.status, total: b.total });
  }
  for (const o of orders) {
    const r = ensure(o.customerId, o.customerName);
    r.orders += 1;
    if (o.status !== "cancelled") r.spend += o.total;
    const d = day(o.createdAt);
    if (d > r.lastActivity) r.lastActivity = d;
    r.history.push({ kind: "Order", ref: o.number, date: d, status: o.status, total: o.total });
  }
  return [...map.values()]
    .map((r) => ({ ...r, history: r.history.sort((a, b) => b.date.localeCompare(a.date)) }))
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

/* ------------------------------------------------------------ inventory */

export interface StaffUnit {
  id: string;
  branchId: string;
  bike: string;
  plate: string;
  mileage: number;
  status: UnitStatus;
}

export async function getStaffUnits(): Promise<StaffUnit[]> {
  const rows = await apiAll<Raw>("/org/inventory", { query: { purpose: undefined } });
  return rows
    .filter((u) => u.purpose !== "sale")
    .map((u) => ({
      id: refId(u),
      branchId: refId(u.branchId),
      bike: modelLabel(refObj<Raw>(u.modelId)),
      plate: u.plate ?? "",
      mileage: u.mileage ?? 0,
      status: u.status,
    }));
}

export interface StaffStockRow {
  id: string;
  productId: string;
  branchId: string;
  branchName: string;
  name: string;
  sku: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

export async function getStaffStock(): Promise<StaffStockRow[]> {
  const rows = await apiAll<Raw>("/org/stock");
  return rows.map((s) => {
    const p = refObj<Raw>(s.productId);
    const b = refObj<Raw>(s.branchId);
    return {
      id: refId(s),
      productId: refId(s.productId),
      branchId: refId(s.branchId),
      branchName: b?.name ?? "",
      name: p?.name ?? "Part",
      sku: p?.sku ?? "",
      onHand: s.onHand ?? 0,
      reserved: s.reserved ?? 0,
      reorderPoint: s.reorderPoint ?? 0,
    };
  });
}

/* --------------------------------------------------------------- orders */

export async function getStaffOrders(): Promise<(Order & { tracking?: { carrier: string; number: string } })[]> {
  const rows = await apiAll<Raw>("/org/orders");
  return rows.map((o) => ({ ...toOrder(o), tracking: o.tracking?.number ? { carrier: o.tracking.carrier, number: o.tracking.number } : undefined }));
}

/* ---------------------------------------------------------------- tasks */

export interface StaffTask {
  id: string;
  kind: "pickup" | "return" | "overdue" | "licence" | "order" | "stock";
  title: string;
  detail: string;
  due: string;
  href: string;
}

/**
 * The API has no task endpoint, so the to-do list is derived from live operational data:
 * pickups to prepare, returns to inspect, licences to verify, orders to pack/hand over and
 * parts at or below their reorder point.
 */
export async function getStaffTasks(): Promise<{ today: string; tasks: StaffTask[] }> {
  const today = todayIso();
  const soon = new Date(`${today}T12:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 2);
  const horizon = soon.toISOString().slice(0, 10);

  const [bookings, orders, stock] = await Promise.all([getStaffBookings(), getStaffOrders(), getStaffStock()]);
  const tasks: StaffTask[] = [];
  for (const b of bookings) {
    if (b.status === "confirmed" && b.start <= horizon) {
      tasks.push({ id: `pickup-${b.id}`, kind: "pickup", title: `Prepare ${b.bike} for pickup`, detail: `${b.reference} · ${b.customerName}${b.plate ? ` · ${b.plate}` : ""}`, due: b.start, href: `/staff/handover/${b.reference}` });
      if (!b.licenseVerified) tasks.push({ id: `licence-${b.id}`, kind: "licence", title: `Verify licence for ${b.customerName}`, detail: `${b.reference}: check the card at handover`, due: b.start, href: `/staff/bookings/${b.reference}` });
    }
    if (b.status === "checked_out" && b.end <= today) {
      tasks.push({ id: `return-${b.id}`, kind: b.end < today ? "overdue" : "return", title: `${b.end < today ? "Overdue return" : "Inspect return"}: ${b.bike}`, detail: `${b.reference} · ${b.customerName}`, due: b.end, href: `/staff/handover/${b.reference}` });
    }
  }
  for (const o of orders) {
    if (o.status === "paid" || o.status === "processing") tasks.push({ id: `pack-${o.id}`, kind: "order", title: `${o.status === "paid" ? "Pick and pack" : "Ship or stage"} order ${o.number}`, detail: `${o.customerName} · ${o.items.length} line${o.items.length === 1 ? "" : "s"}`, due: day(o.createdAt), href: "/staff/orders" });
    if (o.status === "ready_for_pickup") tasks.push({ id: `handover-${o.id}`, kind: "order", title: `Hand over order ${o.number}`, detail: `${o.customerName} is collecting in store`, due: day(o.createdAt), href: "/staff/orders" });
  }
  for (const s of stock) {
    if (s.onHand - s.reserved <= s.reorderPoint) tasks.push({ id: `stock-${s.id}`, kind: "stock", title: `Reorder ${s.name}`, detail: `${s.branchName || "Branch"} · ${s.onHand - s.reserved} available, reorder at ${s.reorderPoint}`, due: today, href: "/staff/inventory" });
  }
  tasks.sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
  return { today, tasks };
}
