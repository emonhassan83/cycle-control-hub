import type { Metadata } from "next";
import { FleetClient } from "@/components/business/FleetClient";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBranchOptions, getFleet, getModelOptions } from "@/lib/data/business";

export const metadata: Metadata = { title: "Fleet" };

export default async function FleetPage() {
  const [rows, branches, models] = await Promise.all([getFleet(), getBranchOptions(), getModelOptions()]);
  return (
    <>
      <PageHeader title="Fleet" description="Every unit you own across rental and sale. Service warnings appear within 500 miles of the next interval." />
      <Panel bodyClassName="p-4">
        <FleetClient rows={rows} branches={branches.map((b) => ({ value: b.value, label: b.label }))} models={models} />
      </Panel>
    </>
  );
}
