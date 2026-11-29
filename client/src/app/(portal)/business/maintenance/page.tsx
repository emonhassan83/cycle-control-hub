import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { MaintenanceClient, type WoRow } from "@/components/business/MaintenanceClient";
import { PageHeader } from "@/components/portal/ui";
import { getPlatformUsers, getWorkOrders, lookups } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Maintenance" };

export default async function MaintenancePage() {
  const { scope } = await getBizScope();
  const [workOrders, users] = await Promise.all([getWorkOrders(scope), getPlatformUsers(scope)]);
  const mechanics = users.filter((u) => u.role === "mechanic" && u.status === "active").map((u) => ({ value: u.id, label: u.name }));
  const rows: WoRow[] = workOrders.map((w) => ({
    id: w.id,
    number: w.number,
    vehicle: w.vehicle,
    customerName: w.customerName,
    branchName: lookups.branch(w.branchId)?.city ?? w.branchId,
    complaint: w.complaint,
    status: w.status,
    priority: w.priority,
    mechanicId: w.mechanicId,
    scheduledFor: w.scheduledFor,
    partsUsed: w.partsUsed.map(({ name, quantity, unitCost }) => ({ name, quantity, unitCost })),
    laborHours: w.laborHours,
    laborRate: w.laborRate,
    checklist: w.checklist,
  }));

  return (
    <>
      <PageHeader title="Maintenance" description="Work orders across your branches. Assign mechanics, set priority and track progress." />
      <MaintenanceClient rows={rows} mechanics={mechanics} />
    </>
  );
}
