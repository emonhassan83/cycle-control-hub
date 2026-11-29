import "server-only";
import { api, apiAll, apiOrNull, apiPage } from "@/lib/api/client";
import { dollars, day, refId, refObj } from "@/lib/api/mappers";
import type {
  AdminOrg,
  AdminOrgDetail,
  AdminOverview,
  AdminPayment,
  AdminPlan,
  AdminRefund,
  AdminReview,
  AdminSubscription,
  AdminUser,
  AdminWebhookEvent,
  AuditEntry,
  CatalogBrand,
  CatalogCategory,
  CatalogMake,
  CatalogModel,
  MonthPoint,
} from "./admin-types";

/**
 * Data access for the Super Admin portal. Every call needs a super_admin token; the API
 * enforces it. Money arrives in cents and is converted to dollars here.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

/* ------------------------------------------------------------- overview */

export async function getOverview(): Promise<AdminOverview> {
  const o = await api<Raw>("/admin/analytics/overview");
  return {
    gmvTotal: dollars(o.gmv?.total),
    gmv30: dollars(o.gmv?.last30Days),
    platformFees: dollars(o.platformFees),
    orgsByStatus: o.organizationsByStatus ?? {},
    usersByRole: o.usersByRole ?? {},
    activeBookings: o.activeBookings ?? 0,
    orders30: o.ordersLast30Days ?? 0,
    months: (o.revenueByMonth ?? []).map(
      (m: Raw): MonthPoint => ({
        month: m.month,
        label: monthLabel(m.month),
        total: dollars(m.total),
        order: dollars(m.order),
        booking: dollars(m.booking),
        work_order: dollars(m.work_order),
        subscription: dollars(m.subscription),
      }),
    ),
    topOrgs: (o.topOrganizations ?? []).map((t: Raw) => ({ organizationId: t.organizationId, name: t.name, gross: dollars(t.gross), payments: t.payments ?? 0 })),
  };
}

/* ----------------------------------------------------------- businesses */

function toOrg(o: Raw): AdminOrg {
  const owner = refObj<Raw>(o.ownerId);
  return {
    id: refId(o),
    name: o.name,
    slug: o.slug,
    status: o.status,
    statusReason: o.statusReason ?? "",
    planCode: o.planCode ?? "starter",
    ownerName: owner?.name ?? "",
    ownerEmail: owner?.email ?? o.email ?? "",
    email: o.email ?? "",
    phone: o.phone ?? "",
    branchCount: o.branchCount ?? 0,
    fleetSize: o.fleetSize ?? 0,
    createdAt: o.createdAt,
    approvedAt: o.approvedAt ?? "",
    commissionBps: typeof o.commissionBps === "number" ? o.commissionBps : null,
    stripeConnect: o.stripeConnectStatus ?? "not_started",
  };
}

export async function getAdminOrganizations(): Promise<AdminOrg[]> {
  return (await apiAll<Raw>("/admin/organizations", { query: { sort: "-createdAt" } })).map(toOrg);
}

export async function getAdminOrganization(id: string): Promise<AdminOrgDetail | null> {
  const o = await apiOrNull<Raw>(`/admin/organizations/${id}`);
  if (!o) return null;
  return {
    ...toOrg(o),
    branches: (o.branches ?? []).map((b: Raw) => ({
      id: refId(b),
      name: b.name,
      slug: b.slug,
      city: b.city ?? "",
      state: b.state ?? "",
      phone: b.phone ?? "",
      hours: b.hours ?? "",
      active: b.active !== false,
    })),
    members: (o.members ?? []).map((m: Raw) => {
      const u = refObj<Raw>(m.userId);
      return { id: refId(m), name: u?.name ?? "", email: u?.email ?? "", role: m.role, status: m.status };
    }),
  };
}

/* ---------------------------------------------------------------- users */

export async function getAdminUsers(): Promise<AdminUser[]> {
  const [users, orgs] = await Promise.all([apiAll<Raw>("/admin/users", { query: { sort: "-createdAt" } }), apiAll<Raw>("/admin/organizations")]);
  const names = new Map(orgs.map((o) => [refId(o), o.name as string]));
  return users.map((u) => ({
    id: refId(u),
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    organizationId: u.organizationId ?? "",
    orgName: names.get(u.organizationId) ?? "",
    membershipRole: u.membershipRole ?? "",
    lastActiveAt: u.lastActiveAt ?? "",
    createdAt: u.createdAt,
  }));
}

/* ------------------------------------------------------------ audit log */

export async function getAuditLog(limit = 100): Promise<AuditEntry[]> {
  const [res, orgs] = await Promise.all([
    apiPage<Raw>("/admin/audit-logs", { query: { limit, sort: "-createdAt" } }),
    apiAll<Raw>("/admin/organizations"),
  ]);
  const names = new Map(orgs.map((o) => [refId(o), o.name as string]));
  return res.data.map((e) => {
    const actor = refObj<Raw>(e.actorId);
    return {
      id: refId(e),
      actor: actor?.name ?? (e.actorRole === "system" ? "System" : e.actorRole ?? "-"),
      actorRole: e.actorRole ?? "",
      action: e.action,
      entity: e.entity,
      entityId: e.entityId ?? "",
      orgName: names.get(refId(e.organizationId)) ?? "",
      ip: e.ip ?? "",
      detail: e.data && typeof e.data === "object" && e.data.reason ? String(e.data.reason) : "",
      at: e.createdAt,
    };
  });
}

/* ------------------------------------------------------------- payments */

export async function getAdminPayments(): Promise<AdminPayment[]> {
  const rows = await apiAll<Raw>("/admin/payments", { query: { sort: "-createdAt" } }, 200);
  return rows.map((p) => ({
    id: refId(p),
    purpose: p.purpose,
    status: p.status,
    amount: dollars(p.amount),
    refunded: dollars(p.refundedAmount),
    fee: dollars((p.transfers ?? []).reduce((s: number, t: Raw) => s + (t.fee ?? 0), 0)),
    customer: refObj<Raw>(p.customerId)?.name ?? "",
    businesses: (p.transfers ?? [])
      .map((t: Raw) => refObj<Raw>(t.organizationId)?.name)
      .filter(Boolean)
      .join(", "),
    createdAt: p.createdAt,
  }));
}

export async function getAdminRefunds(): Promise<AdminRefund[]> {
  const rows = await apiAll<Raw>("/admin/refunds", { query: { sort: "-createdAt" } }, 200);
  return rows.map((r) => ({
    id: refId(r),
    paymentId: refId(r.paymentId),
    business: refObj<Raw>(r.organizationId)?.name ?? "",
    amount: dollars(r.amount),
    reason: r.reason ?? "",
    status: r.status,
    requestedBy: refObj<Raw>(r.requestedBy)?.name ?? "",
    createdAt: r.createdAt,
  }));
}

export async function getWebhookEvents(): Promise<AdminWebhookEvent[]> {
  const rows = await apiAll<Raw>("/admin/webhook-events", { query: { sort: "-createdAt" } }, 200);
  return rows.map((e) => ({
    id: refId(e),
    eventId: e.eventId,
    type: e.type,
    status: e.status,
    attempts: e.attempts ?? 1,
    error: e.error ?? "",
    createdAt: e.createdAt,
  }));
}

/* ---------------------------------------------- plans & subscriptions */

export async function getAdminPlans(): Promise<AdminPlan[]> {
  const rows = await api<Raw[]>("/admin/plans");
  return rows.map((p) => ({
    code: p.code,
    audience: p.audience,
    name: p.name,
    tagline: p.tagline ?? "",
    priceMonthly: dollars(p.priceMonthly),
    priceYearly: dollars(p.priceYearly),
    features: p.features ?? [],
    highlighted: !!p.highlighted,
    commissionBps: typeof p.commissionBps === "number" ? p.commissionBps : null,
    rentalDiscountBps: p.rentalDiscountBps ?? 0,
    active: p.active !== false,
    stripeSynced: !!(p.stripePriceMonthly || p.stripePriceYearly),
  }));
}

export async function getAdminSubscriptions(): Promise<AdminSubscription[]> {
  const rows = await apiAll<Raw>("/admin/subscriptions", { query: { sort: "-createdAt" } }, 200);
  return rows.map((s) => {
    const user = refObj<Raw>(s.userId);
    const org = refObj<Raw>(s.organizationId);
    return {
      id: refId(s),
      subscriber: org?.name ?? user?.name ?? "-",
      audience: s.audience,
      planCode: s.planCode,
      interval: s.interval,
      status: s.status,
      renewsAt: day(s.currentPeriodEnd),
      cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
    };
  });
}

/* --------------------------------------------------------------- reviews */

export async function getAdminReviews(): Promise<AdminReview[]> {
  const rows = await apiAll<Raw>("/admin/reviews", { query: { sort: "-createdAt" } }, 300);
  return rows.map((r) => ({
    id: refId(r),
    targetType: r.targetType,
    author: r.author,
    rating: r.rating,
    title: r.title ?? "",
    body: r.body ?? "",
    verified: !!r.verified,
    status: r.status,
    createdAt: r.createdAt,
  }));
}

/* --------------------------------------------------------------- catalog */

export async function getCatalog() {
  const [makes, models, categories, brands] = await Promise.all([
    api<Raw[]>("/admin/catalog/makes"),
    apiAll<Raw>("/admin/catalog/models", {}, 500),
    api<Raw[]>("/catalog/categories", { auth: false }),
    api<Raw[]>("/catalog/brands", { auth: false }),
  ]);
  return {
    makes: makes.map((m): CatalogMake => ({ id: refId(m), name: m.name, country: m.country ?? "", active: m.active !== false })),
    models: models.map((m): CatalogModel => ({ id: refId(m), makeId: refId(m.makeId), make: m.make, model: m.model, year: m.year, category: m.category, active: m.active !== false })),
    categories: categories.map((c): CatalogCategory => ({ id: refId(c), name: c.name, group: c.group, icon: c.icon ?? "", sort: c.sort ?? 0 })),
    brands: brands.map((b): CatalogBrand => ({ id: refId(b), name: b.name, tagline: b.tagline ?? "" })),
  };
}
