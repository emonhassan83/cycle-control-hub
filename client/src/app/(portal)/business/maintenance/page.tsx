import type { Metadata } from "next";
import { MaintenanceClient } from "@/components/business/MaintenanceClient";
import { PageHeader } from "@/components/portal/ui";
import { getMaintenance } from "@/lib/data/business";

export const metadata: Metadata = { title: "Maintenance" };

export default async function MaintenancePage() {
  const { rows, mechanics, branches } = await getMaintenance();
  return (
    <>
      <PageHeader title="Maintenance" description="Work orders across your branches. Assign mechanics, set priority and track progress." />
      <MaintenanceClient rows={rows} mechanics={mechanics} branches={branches} />
    </>
  );
}
