import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { TeamClient } from "@/components/business/TeamClient";
import { PageHeader } from "@/components/portal/ui";
import { getRolePermissions, getStaffAssignments } from "@/lib/data/business";
import { getBranches } from "@/lib/data/catalog";
import { getPlatformUsers } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { user, scope } = await getBizScope();
  const [users, assignments, permissions, allBranches] = await Promise.all([
    getPlatformUsers(scope),
    getStaffAssignments(scope),
    getRolePermissions(),
    getBranches(),
  ]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const members = users
    .filter((u) => u.role !== "customer" && u.role !== "super_admin")
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      lastActiveAt: u.lastActiveAt,
      branchNames: (assignments.find((a) => a.userId === u.id)?.branchIds ?? []).map((id) => branches.find((b) => b.id === id)?.city ?? id),
    }));

  return (
    <>
      <PageHeader title="Team" description="Staff and mechanics in your organisation, with the branches they work at." />
      <TeamClient members={members} branches={branches.map((b) => ({ value: b.id, label: b.city }))} permissions={permissions} />
    </>
  );
}
