import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { api, ApiError } from "@/lib/api/client";
import { ACCESS_COOKIE } from "@/lib/auth/tokens";
import type { Role, SessionUser } from "@/types";

/**
 * The signed-in user, from the API (`GET /auth/me`) using the access token cookie.
 * proxy.ts refreshes an expired token before rendering, so a missing/invalid token here
 * means the visitor is signed out. Authorization itself is always enforced by the API;
 * these helpers only decide which portal to render.
 */

export const ROLES: Role[] = ["super_admin", "business_owner", "staff", "mechanic", "customer"];

export const roleHome: Record<Role, string> = {
  super_admin: "/admin",
  business_owner: "/business",
  staff: "/staff",
  mechanic: "/mechanic",
  customer: "/account",
};

interface MeResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerifiedAt?: string | null;
  memberships?: { organizationId: { id: string; name: string; slug: string; status: string } | string; role: string; branchIds?: string[] }[];
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  try {
    const me = await api<MeResponse>("/auth/me");
    const m = me.memberships?.[0];
    const org = m && typeof m.organizationId === "object" ? m.organizationId : null;
    return {
      id: me.id,
      name: me.name,
      email: me.email,
      role: me.role,
      organizationId: org?.id ?? (typeof m?.organizationId === "string" ? m.organizationId : undefined),
      organizationName: org?.name,
      organizationStatus: org?.status,
      membershipRole: m?.role,
      branchIds: m?.branchIds ?? [],
      avatarInitials: initials(me.name),
    };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null;
    throw e;
  }
});

/** Use in portal layouts/pages: redirects to login (or the user's own portal) when the role doesn't match. */
export async function requireRole(role: Role, currentPath: string): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(currentPath)}`);
  if (session.role !== role) redirect(`${roleHome[session.role]}?denied=1`);
  return session;
}

/** Any signed-in user (customer pages such as checkout). */
export async function requireUser(currentPath: string): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(currentPath)}`);
  return session;
}
