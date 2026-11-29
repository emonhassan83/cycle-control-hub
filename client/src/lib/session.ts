import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoUsers } from "@/lib/mock/ops";
import type { Role, SessionUser } from "@/types";

/**
 * PHASE 1 DEMO SESSION — NOT AUTHENTICATION.
 * A cookie holds the chosen demo role so the five portals can be navigated.
 * Phase 3 replaces this with the NestJS JWT/refresh-cookie session; real
 * authorization is always enforced by the backend.
 */
export const DEMO_ROLE_COOKIE = "ch_demo_role";

export const ROLES: Role[] = ["super_admin", "business_owner", "staff", "mechanic", "customer"];

export const roleHome: Record<Role, string> = {
  super_admin: "/admin",
  business_owner: "/business",
  staff: "/staff",
  mechanic: "/mechanic",
  customer: "/account",
};

export async function getSession(): Promise<SessionUser | null> {
  const role = (await cookies()).get(DEMO_ROLE_COOKIE)?.value as Role | undefined;
  return role && ROLES.includes(role) ? demoUsers[role] : null;
}

/** Use in portal layouts: redirects to login (or the user's own portal) when the role doesn't match. */
export async function requireRole(role: Role, currentPath: string): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(currentPath)}`);
  if (session.role !== role) redirect(`${roleHome[session.role]}?denied=1`);
  return session;
}
