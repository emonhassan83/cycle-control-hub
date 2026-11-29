/**
 * Data access for the Staff, Mechanic and Customer portals (extra mock rows).
 * Same scoping rules as ops.ts; Phase 3 swaps the bodies for API calls.
 */
import {
  companyProfiles,
  customerInvoices,
  licences,
  loyaltyEntries,
  opsTasks,
  partsRequests,
  savedCards,
} from "@/lib/mock/roles";
import type { Scope } from "./ops";

export { MOCK_TODAY } from "@/lib/mock/ops";

export const getOpsTasks = async (s: Scope = {}) =>
  opsTasks.filter((t) => (!s.organizationId || t.organizationId === s.organizationId) && (!s.branchIds || s.branchIds.includes(t.branchId)));

export const getPartsRequests = async (s: Scope = {}) =>
  partsRequests.filter((r) => (!s.organizationId || r.organizationId === s.organizationId) && (!s.mechanicId || r.mechanicId === s.mechanicId));

export const getLoyaltyEntries = async (customerId: string) => loyaltyEntries.filter((l) => l.customerId === customerId);
export const getSavedCards = async (customerId: string) => savedCards.filter((c) => c.customerId === customerId);
export const getCustomerInvoices = async (customerId: string) => customerInvoices.filter((i) => i.customerId === customerId);
export const getCompanyProfile = async (customerId: string) => companyProfiles.find((c) => c.customerId === customerId) ?? null;
export const getLicence = async (customerId: string) => licences.find((l) => l.customerId === customerId) ?? null;
/** Licence number on file for a customer (used by staff to match at handover). */
export const getLicenceNumber = async (customerId: string) => licences.find((l) => l.customerId === customerId)?.number ?? "";

/** ISO date (YYYY-MM-DD) plus n days. */
export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Parts + labour total for a work order. */
export const workOrderTotal = (w: { partsUsed: { quantity: number; unitCost: number }[]; laborHours: number; laborRate: number }) =>
  w.partsUsed.reduce((s, p) => s + p.quantity * p.unitCost, 0) + w.laborHours * w.laborRate;
