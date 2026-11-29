"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { cents } from "@/lib/api/mappers";
import { run } from "./result";

const refresh = (...paths: string[]) => {
  for (const p of paths) revalidatePath(p);
};

/* ------------------------------------------------------------ businesses */

export async function setOrganizationStatus(id: string, status: "approved" | "suspended" | "rejected", reason?: string, commissionBps?: number) {
  return run(async () => {
    await api(`/admin/organizations/${id}/status`, { method: "PATCH", body: { status, reason: reason || undefined, commissionBps } });
    refresh("/admin", "/admin/businesses", `/admin/businesses/${id}`, "/admin/commissions", "/locations");
  });
}

/** Sets a business-specific commission (basis points) or clears it with null. */
export async function setOrganizationCommission(id: string, commissionBps: number | null) {
  return run(async () => {
    await api(`/admin/organizations/${id}`, { method: "PATCH", body: { commissionBps } });
    refresh("/admin/businesses", `/admin/businesses/${id}`, "/admin/commissions");
  });
}

/* ----------------------------------------------------------------- users */

export async function setUserStatus(id: string, status: "active" | "blocked", reason?: string) {
  return run(async () => {
    await api(`/admin/users/${id}/status`, { method: "PATCH", body: { status, reason: reason || undefined } });
    refresh("/admin/users");
  });
}

/* --------------------------------------------------------------- reviews */

export async function setReviewStatus(id: string, status: "published" | "hidden" | "flagged") {
  return run(async () => {
    await api(`/admin/reviews/${id}`, { method: "PATCH", body: { status } });
    refresh("/admin/reviews");
  });
}

/* ---------------------------------------------------------------- catalog */

export type CatalogKind = "makes" | "models" | "categories" | "brands";

export async function saveCatalogItem(kind: CatalogKind, id: string | null, body: Record<string, unknown>) {
  return run(async () => {
    await api(id ? `/admin/catalog/${kind}/${id}` : `/admin/catalog/${kind}`, { method: id ? "PATCH" : "POST", body });
    refresh("/admin/catalog");
  });
}

export async function deleteCatalogItem(kind: CatalogKind, id: string) {
  return run(async () => {
    await api(`/admin/catalog/${kind}/${id}`, { method: "DELETE" });
    refresh("/admin/catalog");
  });
}

/* ------------------------------------------------------------------ plans */

export async function updatePlan(code: string, body: { priceMonthly: number; priceYearly: number; tagline: string; commissionBps?: number | null }) {
  return run(async () => {
    const { priceMonthly, priceYearly, ...rest } = body;
    const payload: Record<string, unknown> = { ...rest, priceMonthly: cents(priceMonthly), priceYearly: cents(priceYearly) };
    if (payload.commissionBps === null) delete payload.commissionBps;
    await api(`/admin/plans/${code}`, { method: "PATCH", body: payload });
    refresh("/admin/subscriptions", "/admin/commissions", "/pricing");
  });
}

export async function syncPlanStripe(code: string) {
  return run(async () => {
    await api(`/admin/plans/${code}/sync-stripe`, { method: "POST" });
    refresh("/admin/subscriptions");
  });
}
