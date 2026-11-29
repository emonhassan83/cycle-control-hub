/**
 * Data access for portal pages. Phase 1 reads mocks and applies the same scoping
 * the backend will enforce (organization / branch / assignee / customer).
 * Phase 3 replaces these with authenticated API calls; the backend stays the
 * source of truth for authorization.
 */
import { branches, motorcycles, organizations } from "@/lib/mock/catalog";
import {
  bookings,
  demoUsers,
  garage,
  inventoryUnits,
  notifications,
  orders,
  platformUsers,
  stockLevels,
  suppliers,
  transactions,
  workOrders,
} from "@/lib/mock/ops";
import { products, saleListings } from "@/lib/mock/shop";
import type { Role } from "@/types";

export const getDemoUser = async (role: Role) => demoUsers[role];

export interface Scope {
  organizationId?: string;
  branchIds?: string[];
  customerId?: string;
  mechanicId?: string;
}

const inScope = (row: { organizationId?: string; branchId?: string }, s: Scope) =>
  (!s.organizationId || row.organizationId === s.organizationId) &&
  (!s.branchIds || !row.branchId || s.branchIds.includes(row.branchId));

export const getBookings = async (s: Scope = {}) =>
  bookings.filter((b) => inScope(b, s) && (!s.customerId || b.customerId === s.customerId));
export const getBookingByRef = async (ref: string) => bookings.find((b) => b.reference === ref) ?? null;
export const getOrders = async (s: Scope = {}) =>
  orders.filter((o) => inScope(o, s) && (!s.customerId || o.customerId === s.customerId));
export const getWorkOrders = async (s: Scope = {}) =>
  workOrders.filter(
    (w) =>
      inScope(w, s) && (!s.customerId || w.customerId === s.customerId) && (!s.mechanicId || w.mechanicId === s.mechanicId),
  );
export const getWorkOrder = async (id: string) => workOrders.find((w) => w.id === id) ?? null;
export const getInventoryUnits = async (s: Scope = {}) => inventoryUnits.filter((u) => inScope(u, s));
export const getStockLevels = async (s: Scope = {}) =>
  stockLevels.filter((l) => !s.branchIds || s.branchIds.includes(l.branchId));
export const getSuppliers = async (s: Scope = {}) =>
  suppliers.filter((x) => !s.organizationId || x.organizationId === s.organizationId);
export const getTransactions = async (s: Scope = {}) =>
  transactions.filter((t) => !s.organizationId || t.organizationId === s.organizationId);
export const getPlatformUsers = async (s: Scope = {}) =>
  platformUsers.filter((u) => !s.organizationId || u.organizationId === s.organizationId);
export const getNotifications = async () => notifications;
export const getGarage = async (s: Scope = {}) => garage.filter((v) => !s.customerId || v.customerId === s.customerId);
export const getOrgSaleListings = async (s: Scope = {}) => saleListings.filter((l) => inScope(l, s));

/** Lookup helpers for joining ids to display names in tables. */
export const lookups = {
  model: (id: string) => motorcycles.find((m) => m.id === id),
  branch: (id: string) => branches.find((b) => b.id === id),
  org: (id: string) => organizations.find((o) => o.id === id),
  product: (id: string) => products.find((p) => p.id === id),
};
