"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { cents } from "@/lib/api/mappers";
import { signOut } from "@/lib/auth-actions";
import { getSession } from "@/lib/session";
import { run } from "./result";

const done = <T>(paths: string[], fn: () => Promise<T>) =>
  run(async () => {
    const r = await fn();
    for (const p of paths) revalidatePath(p);
    return r;
  });

/* profile */
export async function updateProfile(v: { name: string; phone: string; dateOfBirth?: string; defaultAddress?: { line1: string; city: string; state: string; postalCode: string; country?: string } }) {
  return done(["/account/profile", "/account"], () => api("/me/profile", { method: "PATCH", body: { ...v, dateOfBirth: v.dateOfBirth || undefined } }));
}
export async function saveLicence(v: { number: string; state: string; expiresAt: string }) {
  return done(["/account/profile"], () => api("/me/licence", { method: "PUT", body: v }));
}
export async function changePassword(currentPassword: string, newPassword: string) {
  const r = await run(() => api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } }));
  if (r.ok) await signOut();
  return r;
}
export async function saveCompany(v: { name: string; taxId?: string; billingAddress: { line1: string; city: string; state: string; postalCode: string; country?: string } }) {
  return done(["/account/company", "/account/billing"], () => api("/me/company", { method: "PUT", body: v }));
}

/* garage */
export interface GarageInput { nickname: string; makeSlug: string; make: string; model: string; year: number; mileage: number; nextServiceDueMi?: number }
export async function addGarageVehicle(v: GarageInput) {
  return done(["/account/garage", "/account"], () => api("/me/garage", { method: "POST", body: v }));
}
export async function updateGarageMileage(id: string, mileage: number) {
  return done(["/account/garage", "/account"], () => api(`/me/garage/${id}`, { method: "PATCH", body: { mileage } }));
}
export async function removeGarageVehicle(id: string) {
  return done(["/account/garage", "/account"], () => api(`/me/garage/${id}`, { method: "DELETE" }));
}

/* wishlist */
/** Saves or removes a storefront item. Signed-out visitors get `signedIn: false` and keep a local list. */
export async function syncWishlistItem(kind: "product" | "listing", refId: string, save: boolean) {
  if (!(await getSession())) return { ok: true as const, data: { signedIn: false } };
  return done(["/account/wishlist", "/account"], async () => {
    if (save) await api("/me/wishlist", { method: "POST", body: { kind, refId } });
    else {
      const items = await api<{ id?: string; _id?: string; kind: string; refId: string }[]>("/me/wishlist");
      const item = items.find((i) => i.kind === kind && String(i.refId) === refId);
      if (item) await api(`/me/wishlist/${item.id ?? item._id}`, { method: "DELETE" });
    }
    return { signedIn: true };
  });
}
export async function setWishlistAlert(id: string, dollarsBelow: number | null) {
  return done(["/account/wishlist"], () => api(`/me/wishlist/${id}`, { method: "PATCH", body: { alertBelow: dollarsBelow === null ? null : cents(dollarsBelow) } }));
}
export async function removeWishlistItem(id: string) {
  return done(["/account/wishlist"], () => api(`/me/wishlist/${id}`, { method: "DELETE" }));
}

/* rentals & service */
export async function cancelBooking(id: string) {
  return done(["/account/rentals", "/account"], () => api(`/me/bookings/${id}/cancel`, { method: "POST" }));
}
export async function cancelServiceBooking(id: string) {
  return done(["/account/service"], () => api(`/me/service-bookings/${id}/cancel`, { method: "POST" }));
}
export async function payServiceBooking(id: string) {
  const r = await run(() => api<{ paymentId: string; checkoutUrl: string | null }>(`/me/service-bookings/${id}/pay`, { method: "POST" }));
  if (!r.ok) return r;
  redirect(r.data.checkoutUrl ?? `/checkout/pay/${r.data.paymentId}`);
}
export interface ServiceBookingInput { branchId: string; serviceIds: string[]; garageVehicleId?: string; vehicle?: string; mileage?: number; preferredDate: string; complaint: string }
export async function createServiceBooking(v: ServiceBookingInput) {
  return done(["/account/service"], () => api<{ id: string; number: string }>("/me/service-bookings", { method: "POST", body: { ...v, preferredDate: new Date(`${v.preferredDate}T09:00:00Z`).toISOString() } }));
}

/* membership */
export async function subscribe(planCode: string, interval: "month" | "year") {
  const r = await run(() => api<{ checkoutUrl: string | null }>("/me/subscription/checkout", { method: "POST", body: { planCode, interval } }));
  if (!r.ok) return r;
  revalidatePath("/account/membership");
  if (r.data.checkoutUrl) redirect(r.data.checkoutUrl);
  return r;
}
export async function openBillingPortal() {
  const r = await run(() => api<{ url: string }>("/me/subscription/portal", { method: "POST" }));
  if (r.ok) redirect(r.data.url);
  return r;
}

/* business application */
export async function applyForBusiness(v: { name: string; email: string; phone?: string; website?: string; description?: string; address?: { line1: string; city: string; state: string; postalCode: string }; planCode?: string }) {
  return done(["/", "/account"], () => api("/organizations/apply", { method: "POST", body: v }));
}

/* notifications */
export async function markNotificationRead(id: string) {
  return run(() => api(`/me/notifications/${id}/read`, { method: "PATCH" }));
}
export async function markAllNotificationsRead() {
  return done(["/account"], () => api("/me/notifications/read-all", { method: "POST" }));
}
