import "server-only";
import { api, apiAll, apiOrNull, apiPage } from "@/lib/api/client";
import { dollars, toBranch, toOrder, toPlan, toServiceOffering } from "@/lib/api/mappers";
import type { Branch, Order, Plan, ServiceOffering } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Raw = Record<string, any>;

export const getServerCart = () => api<{ lines: Raw[]; subtotal: number; itemCount: number }>("/me/cart");

export const getPaymentConfig = () => api<{ mode: string; currency: string }>("/payments/config", { auth: false, revalidate: 60 });

export async function getMyPayments(): Promise<Raw[]> {
  return apiAll<Raw>("/me/payments", {}, 100);
}
export async function getMyPayment(id: string): Promise<Raw | null> {
  return /^[a-f0-9]{24}$/i.test(id) ? apiOrNull<Raw>(`/me/payments/${id}`) : null;
}

export async function getMyOrders(): Promise<Order[]> {
  return (await apiAll<Raw>("/me/orders", {}, 200)).map(toOrder);
}
/** Raw order (detail page needs branch/address/paidAt). */
export const getMyOrderRaw = (id: string) => apiOrNull<Raw>(`/me/orders/${encodeURIComponent(id)}`);
export async function getOrdersForPayment(paymentId: string): Promise<Raw[]> {
  return (await apiAll<Raw>("/me/orders", {}, 200)).filter((o) => String(o.paymentId) === paymentId);
}

export const getMyBookings = () => apiAll<Raw>("/me/bookings", { query: { sort: "-start" } }, 200);
export async function getMyBookingByRef(ref: string): Promise<Raw | null> {
  const page = await apiPage<Raw>("/me/bookings", { query: { q: ref, limit: 20 } });
  return page.data.find((b) => b.reference === ref) ?? null;
}

export const getDashboard = () => api<Raw>("/me/dashboard");
export const getMyGarage = () => api<Raw[]>("/me/garage");
export const getGarageHistory = (id: string) => api<Raw[]>(`/me/garage/${id}/history`).catch(() => [] as Raw[]);
export const getWishlist = () => api<Raw[]>("/me/wishlist");
export const getMyInvoices = () => apiAll<Raw>("/me/invoices", {}, 200);
export const getProfile = () => api<Raw>("/me/profile");
export const getSubscription = () => api<{ subscription: Raw | null; plan: Raw | null }>("/me/subscription");
export const getMyServiceBookings = () => apiAll<Raw>("/me/service-bookings", {}, 200);

export async function getCustomerPlans(): Promise<Plan[]> {
  return (await api<Raw[]>("/plans", { auth: false, revalidate: 60, query: { audience: "customer" } })).map(toPlan);
}
export async function getBusinessPlans(): Promise<Plan[]> {
  return (await api<Raw[]>("/plans", { auth: false, revalidate: 60, query: { audience: "business" } })).map(toPlan);
}
export async function getPublicBranches(): Promise<Branch[]> {
  return (await api<Raw[]>("/branches", { auth: false, revalidate: 60 })).map(toBranch);
}
export async function getPublicServices(branch?: string): Promise<(ServiceOffering & { branchIds: string[] })[]> {
  const rows = await api<Raw[]>("/services", { auth: false, revalidate: 60, query: { branch } });
  return rows.map((s) => ({ ...toServiceOffering(s), branchIds: (s.branches ?? []).map((b: Raw) => String(b.id)) }));
}
export { dollars };
