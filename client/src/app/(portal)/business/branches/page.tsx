import type { Metadata } from "next";
import { BranchesClient } from "@/components/business/BranchesClient";
import { getBizScope } from "@/components/business/scope";
import { PageHeader } from "@/components/portal/ui";
import { getBranchOps } from "@/lib/data/business";
import { getBranches } from "@/lib/data/catalog";
import { getInventoryUnits } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Branches" };

export default async function BranchesPage() {
  const { user, scope } = await getBizScope();
  const [allBranches, ops, units] = await Promise.all([getBranches(), getBranchOps(scope), getInventoryUnits(scope)]);
  const cards = allBranches
    .filter((b) => b.organizationId === user.organizationId)
    .map((b) => {
      const o = ops.find((x) => x.branchId === b.id);
      return {
        id: b.id,
        name: b.name,
        address: b.address,
        phone: b.phone,
        hours: b.hours,
        manager: o?.manager ?? "Unassigned",
        staffCount: o?.staffIds.length ?? 0,
        fleetCount: units.filter((u) => u.branchId === b.id).length,
      };
    });

  return (
    <>
      <PageHeader title="Branches" description="Your locations, opening hours and headcount." />
      <BranchesClient branches={cards} />
    </>
  );
}
