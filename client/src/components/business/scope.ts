import "server-only";
import { requireRole } from "@/lib/session";
import type { Scope } from "@/lib/data/ops";

/** Resolves the signed-in business owner and the tenant scope every query must use. */
export async function getBizScope(path = "/business") {
  const user = await requireRole("business_owner", path);
  const scope: Scope = { organizationId: user.organizationId };
  const branchScope: Scope = { organizationId: user.organizationId, branchIds: user.branchIds };
  return { user, scope, branchScope };
}
