"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_ROLE_COOKIE, ROLES, roleHome } from "@/lib/session";
import type { Role } from "@/types";

/** Only same-site relative paths are allowed as post-login destinations. */
function safeNext(next: string | null | undefined, role: Role) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return roleHome[role];
  return next.startsWith(roleHome[role]) ? next : roleHome[role];
}

/** Phase 1 demo sign-in: picks a role. Replaced by real login in Phase 3. */
export async function signInAsDemo(formData: FormData) {
  const role = formData.get("role") as Role;
  if (!ROLES.includes(role)) throw new Error("Unknown role");
  (await cookies()).set(DEMO_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  redirect(safeNext(formData.get("next") as string | null, role));
}

export async function signOut() {
  (await cookies()).delete(DEMO_ROLE_COOKIE);
  redirect("/login");
}
