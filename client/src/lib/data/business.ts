/**
 * Data access for the Business Owner portal (Phase 1 mocks). Every accessor takes
 * a Scope and filters by organization, mirroring what the backend will enforce.
 */
import {
  branchOps,
  durationDiscounts,
  invoices,
  listingViews,
  monthlySeries,
  orgFinance,
  orgProfiles,
  orgSubscriptions,
  payouts,
  purchaseOrders,
  rolePermissions,
  seasonalRules,
  serviceThroughput,
  staffAssignments,
  topSellers,
  unitDocuments,
} from "@/lib/mock/business";
import type { Scope } from "@/lib/data/ops";

const org = <T extends { organizationId: string }>(rows: T[], s: Scope) =>
  rows.filter((r) => !s.organizationId || r.organizationId === s.organizationId);

export const getPurchaseOrders = async (s: Scope = {}) => org(purchaseOrders, s);
export const getMonthlySeries = async (s: Scope = {}) => org(monthlySeries, s);
export const getSeasonalRules = async (s: Scope = {}) => org(seasonalRules, s);
export const getDurationDiscounts = async (s: Scope = {}) => org(durationDiscounts, s);
export const getBranchOps = async (s: Scope = {}) => org(branchOps, s);
export const getStaffAssignments = async (s: Scope = {}) => org(staffAssignments, s);
export const getRolePermissions = async () => rolePermissions;
export const getInvoices = async (s: Scope = {}) => org(invoices, s);
export const getPayouts = async (s: Scope = {}) => org(payouts, s);
export const getOrgFinance = async (s: Scope = {}) => org(orgFinance, s)[0] ?? null;
export const getOrgSubscription = async (s: Scope = {}) => org(orgSubscriptions, s)[0] ?? null;
export const getOrgProfile = async (s: Scope = {}) => org(orgProfiles, s)[0] ?? null;
export const getTopSellers = async (s: Scope = {}) => org(topSellers, s);
export const getServiceThroughput = async (s: Scope = {}) => org(serviceThroughput, s);
export const getListingViews = async () => listingViews;
export const getUnitDocuments = async () => unitDocuments;
