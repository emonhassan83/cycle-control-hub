"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api/client";
import { cents } from "@/lib/api/mappers";
import { run, type ActionResult } from "./result";

/** Server Actions for the Business Owner portal. Money arrives in dollars and is sent as cents. */

const done = <T,>(paths: string[], fn: () => Promise<T>): Promise<ActionResult<T>> =>
  run(async () => {
    const out = await fn();
    for (const p of paths) revalidatePath(p);
    return out;
  });

const call = (path: string, method: "POST" | "PATCH" | "DELETE" | "PUT", body?: unknown) => api<unknown>(path, { method, body });

/* ---------------------------------------------------------------- org */

export interface ProfileInput {
  name: string;
  email: string;
  phone?: string;
  website?: string;
  description?: string;
  address?: { line1: string; line2?: string; city: string; state: string; postalCode: string };
}
export async function updateOrgAction(input: ProfileInput) {
  return done(["/business/settings", "/business"], () => call("/org", "PATCH", input));
}

/* ----------------------------------------------------------- branches */

export interface BranchInput {
  name: string;
  city: string;
  state: string;
  address: string;
  phone?: string;
  hours?: string;
  minAge?: number;
  mileageLimitPerDay?: number;
  overagePerMile?: number;
  pickupTimes?: string[];
}
const rules = (i: BranchInput) => {
  const r: Record<string, unknown> = {};
  if (i.minAge !== undefined) r.minAge = i.minAge;
  if (i.mileageLimitPerDay !== undefined) r.mileageLimitPerDay = i.mileageLimitPerDay;
  if (i.overagePerMile !== undefined) r.overagePerMileCents = cents(i.overagePerMile);
  if (i.pickupTimes?.length) r.pickupTimes = i.pickupTimes;
  return Object.keys(r).length ? r : undefined;
};
const branchBody = (i: BranchInput) => ({ name: i.name, city: i.city, state: i.state, address: i.address, phone: i.phone || undefined, hours: i.hours || undefined, rentalRules: rules(i) });
export async function createBranchAction(i: BranchInput) {
  return done(["/business/branches"], () => call("/org/branches", "POST", branchBody(i)));
}
export async function updateBranchAction(id: string, i: BranchInput & { active?: boolean }) {
  return done(["/business/branches"], () => call(`/org/branches/${id}`, "PATCH", { ...branchBody(i), ...(i.active !== undefined ? { active: i.active } : {}) }));
}

/* --------------------------------------------------------------- team */

export async function inviteMemberAction(i: { name: string; email: string; role: "staff" | "mechanic"; branchIds: string[] }) {
  return done(["/business/team"], () => call("/org/members", "POST", i));
}
export async function updateMemberAction(id: string, i: { role?: "staff" | "mechanic"; branchIds?: string[]; status?: "active" | "disabled" }) {
  return done(["/business/team"], () => call(`/org/members/${id}`, "PATCH", i));
}

/* -------------------------------------------------------------- fleet */

export interface UnitInput {
  modelId: string;
  branchId: string;
  vin: string;
  plate?: string;
  purpose: "rental" | "sale" | "both";
  condition: "new" | "used" | "certified";
  mileage?: number;
  nextServiceAtMi?: number;
  color?: string;
}
export async function createUnitAction(i: UnitInput) {
  return done(["/business/fleet"], () => call("/org/inventory", "POST", i));
}
export async function setUnitStatusAction(id: string, status: "available" | "maintenance" | "retired") {
  return done(["/business/fleet", `/business/fleet/${id}`, "/business/rentals/calendar"], () => call(`/org/inventory/${id}/status`, "PATCH", { status }));
}

/* ----------------------------------------------------------- listings */

export interface ListingInput {
  unitId: string;
  price: number;
  msrp?: number;
  features?: string[];
  description?: string;
}
/** Creates a draft listing, optionally publishing it. A publish failure keeps the draft and reports why. */
export async function createListingAction(i: ListingInput, publish: boolean): Promise<ActionResult<{ id: string; published: boolean }>> {
  const created = await run(() => api<{ id: string }>("/org/listings", { method: "POST", body: { unitId: i.unitId, price: cents(i.price), msrp: i.msrp ? cents(i.msrp) : undefined, features: i.features?.length ? i.features : undefined, description: i.description || undefined } }));
  if (!created.ok) return created;
  revalidatePath("/business/listings");
  if (!publish) return { ok: true, data: { id: created.data.id, published: false } };
  const pub = await run(() => call(`/org/listings/${created.data.id}/publish`, "POST"));
  if (!pub.ok) return { ...pub, error: `Saved as a draft, but it could not be published: ${pub.error}` };
  revalidatePath("/business/listings");
  return { ok: true, data: { id: created.data.id, published: true } };
}
export async function listingTransitionAction(id: string, to: "publish" | "unpublish" | "mark-sold") {
  return done(["/business/listings", "/business/fleet"], () => call(`/org/listings/${id}/${to}`, "POST"));
}

/* ------------------------------------------------------------ rentals */

export async function cancelBookingAction(id: string, reason: string) {
  return done(["/business/rentals", "/business/rentals/calendar", "/business"], () => call(`/org/bookings/${id}/cancel`, "POST", { reason: reason || undefined }));
}

export interface RateInput {
  branchId: string;
  modelId: string;
  dailyRate: number;
  weeklyRate: number;
  deposit: number;
  mileageLimitPerDay?: number;
  overagePerMile?: number;
}
export async function createRateAction(i: RateInput) {
  return done(["/business/rentals/rates"], () => call("/org/rental-rates", "POST", { branchId: i.branchId, modelId: i.modelId, dailyRate: cents(i.dailyRate), weeklyRate: cents(i.weeklyRate), deposit: cents(i.deposit), mileageLimitPerDay: i.mileageLimitPerDay, overagePerMile: i.overagePerMile === undefined ? undefined : cents(i.overagePerMile) }));
}
export interface RatePatch {
  dailyRate?: number;
  weeklyRate?: number;
  deposit?: number;
  mileageLimitPerDay?: number;
  overagePerMile?: number;
  active?: boolean;
  seasonal?: { from: string; to: string; multiplier: number }[];
}
export async function updateRateAction(id: string, p: RatePatch) {
  return done(["/business/rentals/rates"], () =>
    call(`/org/rental-rates/${id}`, "PATCH", {
      ...p,
      dailyRate: p.dailyRate === undefined ? undefined : cents(p.dailyRate),
      weeklyRate: p.weeklyRate === undefined ? undefined : cents(p.weeklyRate),
      deposit: p.deposit === undefined ? undefined : cents(p.deposit),
      overagePerMile: p.overagePerMile === undefined ? undefined : cents(p.overagePerMile),
    }),
  );
}
export async function deleteRateAction(id: string) {
  return done(["/business/rentals/rates"], () => call(`/org/rental-rates/${id}`, "DELETE"));
}

export interface ExtraInput {
  kind: "addon" | "insurance";
  code?: string;
  tier?: "basic" | "premium";
  name: string;
  description?: string;
  pricePerDay: number;
  deductible?: number;
}
export async function createExtraAction(i: ExtraInput) {
  return done(["/business/rentals/rates"], () => call("/org/rental-extras", "POST", { ...i, pricePerDay: cents(i.pricePerDay), deductible: i.deductible === undefined ? undefined : cents(i.deductible) }));
}
export async function updateExtraAction(id: string, p: { pricePerDay?: number; active?: boolean }) {
  return done(["/business/rentals/rates"], () => call(`/org/rental-extras/${id}`, "PATCH", { ...p, pricePerDay: p.pricePerDay === undefined ? undefined : cents(p.pricePerDay) }));
}
export async function deleteExtraAction(id: string) {
  return done(["/business/rentals/rates"], () => call(`/org/rental-extras/${id}`, "DELETE"));
}

/* -------------------------------------------------------------- stock */

export async function adjustStockAction(i: { productId: string; branchId: string; delta: number; reason: string }) {
  return done(["/business/stock", "/business"], () => call("/org/stock/adjust", "POST", i));
}
export async function setReorderPointAction(id: string, reorderPoint: number) {
  return done(["/business/stock", "/business"], () => call(`/org/stock/${id}`, "PATCH", { reorderPoint }));
}

export interface SupplierInput {
  name: string;
  contact?: string;
  email?: string;
  phone?: string;
  leadTimeDays?: number;
}
export async function createSupplierAction(i: SupplierInput) {
  return done(["/business/suppliers"], () => call("/org/suppliers", "POST", i));
}
export async function updateSupplierAction(id: string, i: SupplierInput) {
  return done(["/business/suppliers"], () => call(`/org/suppliers/${id}`, "PATCH", i));
}
export async function deleteSupplierAction(id: string) {
  return done(["/business/suppliers"], () => call(`/org/suppliers/${id}`, "DELETE"));
}

export async function createPoAction(i: { supplierId: string; branchId: string; lines: { productId: string; quantity: number; unitCost: number }[] }) {
  return done(["/business/suppliers"], () => call("/org/purchase-orders", "POST", { ...i, lines: i.lines.map((l) => ({ ...l, unitCost: cents(l.unitCost) })) }));
}
export async function poTransitionAction(id: string, to: "order" | "cancel") {
  return done(["/business/suppliers"], () => call(`/org/purchase-orders/${id}/${to}`, "POST"));
}
export async function receivePoAction(id: string, lines: { productId: string; quantity: number }[]) {
  return done(["/business/suppliers", "/business/stock"], () => call(`/org/purchase-orders/${id}/receive`, "POST", { lines }));
}

/* -------------------------------------------------------- maintenance */

export async function updateWorkOrderAction(id: string, p: { mechanicId?: string; priority?: "low" | "normal" | "high"; scheduledFor?: string }) {
  return done(["/business/maintenance", "/business"], () => call(`/org/work-orders/${id}`, "PATCH", { ...p, scheduledFor: p.scheduledFor ? new Date(`${p.scheduledFor.slice(0, 10)}T12:00:00Z`).toISOString() : undefined }));
}
export async function createWorkOrderAction(i: { branchId: string; vehicle: string; complaint: string; priority?: "low" | "normal" | "high"; mechanicId?: string }) {
  return done(["/business/maintenance", "/business"], () => call("/org/work-orders", "POST", i));
}
export async function setWorkOrderStatusAction(id: string, status: string) {
  return done(["/business/maintenance", "/business"], () => call(`/org/work-orders/${id}/status`, "PATCH", { status }));
}

/* ------------------------------------------------------------- orders */

export async function setOrderStatusAction(id: string, status: string, tracking?: { carrier: string; number: string }) {
  return done(["/business/orders", "/business"], () => call(`/org/orders/${id}/status`, "PATCH", { status, tracking }));
}
export async function refundOrderAction(id: string, amount: number, reason: string) {
  return done(["/business/orders", "/business/finance"], () => call(`/org/orders/${id}/refund`, "POST", { amount: cents(amount), reason }));
}

/* ------------------------------------------------------------ finance */

export async function connectPayoutsAction() {
  return run(async () => {
    const r = await api<{ url: string | null }>("/org/payouts/connect", { method: "POST" });
    revalidatePath("/business/finance");
    revalidatePath("/business");
    return r;
  });
}

/* ------------------------------------------------------- subscription */

/** Starts a plan checkout. Simulation mode activates the plan immediately (no URL). */
export async function subscribeAction(planCode: string, interval: "month" | "year"): Promise<ActionResult<{ activated: boolean }>> {
  const r = await run(() => api<{ checkoutUrl?: string | null }>("/org/subscription/checkout", { method: "POST", body: { planCode, interval } }));
  if (!r.ok) return r;
  if (r.data.checkoutUrl) redirect(r.data.checkoutUrl);
  revalidatePath("/business/subscription");
  revalidatePath("/business");
  return { ok: true, data: { activated: true } };
}

export async function billingPortalAction(): Promise<ActionResult<{ url: string }>> {
  const r = await run(() => api<{ url: string }>("/org/subscription/portal", { method: "POST" }));
  if (!r.ok) return r.status === 503 ? { ...r, error: "The billing portal is not available in this test environment." } : r;
  redirect(r.data.url);
}
