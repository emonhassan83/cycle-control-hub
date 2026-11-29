/**
 * Data access for the Super Admin portal. Phase 1 reads mocks; Phase 3 swaps
 * bodies for authenticated API calls while keeping these signatures.
 */
import { organizations } from "@/lib/mock/catalog";
import { reviews } from "@/lib/mock/shop";
import { platformUsers, transactions } from "@/lib/mock/ops";
import {
  activeSubscriptions,
  auditLog,
  commissionOverrides,
  commissionRules,
  extraTransactions,
  monthlySeries,
  payouts,
  platformActivity,
  refunds,
  revenueMix,
  reviewQueue,
  subscriptionStats,
  todayStats,
  webhookEvents,
} from "@/lib/mock/admin";

export const getAdminOrganization = async (id: string) => organizations.find((o) => o.id === id) ?? null;
export const getAllUsers = async () => platformUsers;
export const getUsersForOrg = async (organizationId: string) => platformUsers.filter((u) => u.organizationId === organizationId);
export const getAllTransactions = async () => [...transactions, ...extraTransactions];
export const getOrgTransactions = async (organizationId: string) =>
  [...transactions, ...extraTransactions].filter((t) => t.organizationId === organizationId);
export const getMonthlySeries = async () => monthlySeries;
export const getRevenueMix = async () => revenueMix;
export const getTodayStats = async () => todayStats;
export const getPlatformActivity = async () => platformActivity;
export const getPayouts = async () => payouts;
export const getRefunds = async () => refunds;
export const getWebhookEvents = async () => webhookEvents;
export const getActiveSubscriptions = async () => activeSubscriptions;
export const getSubscriptionStats = async () => subscriptionStats;
export const getAuditLog = async () => auditLog;
export const getCommissionRules = async () => commissionRules;
export const getCommissionOverrides = async () => commissionOverrides;

export async function getReviewQueue() {
  return reviewQueue.map((q) => ({ ...q, review: reviews.find((r) => r.id === q.reviewId)! })).filter((q) => q.review);
}
