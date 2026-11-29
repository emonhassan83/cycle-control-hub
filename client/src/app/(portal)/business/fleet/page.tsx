import type { Metadata } from "next";
import { FleetClient } from "@/components/business/FleetClient";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBranches, getMotorcycles } from "@/lib/data/catalog";
import { getInventoryUnits, lookups } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Fleet" };

export default async function FleetPage() {
  const { user, scope } = await getBizScope();
  const [units, allBranches, models] = await Promise.all([getInventoryUnits(scope), getBranches(), getMotorcycles()]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const rows = units.map((u) => {
    const m = lookups.model(u.modelId);
    return {
      id: u.id,
      model: m ? `${m.make} ${m.model}` : u.modelId,
      vinLast6: u.vinLast6,
      plate: u.plate,
      branchId: u.branchId,
      branchName: lookups.branch(u.branchId)?.city ?? u.branchId,
      purpose: u.purpose,
      status: u.status,
      mileage: u.mileage,
      nextServiceAtMi: u.nextServiceAtMi,
    };
  });

  return (
    <>
      <PageHeader title="Fleet" description="Every unit you own across rental and sale. Service warnings appear within 500 miles of the next interval." />
      <Panel bodyClassName="p-4">
        <FleetClient
          rows={rows}
          branches={branches.map((b) => ({ value: b.id, label: b.city }))}
          models={models.map((m) => ({ value: m.id, label: `${m.make} ${m.model}` }))}
        />
      </Panel>
    </>
  );
}
