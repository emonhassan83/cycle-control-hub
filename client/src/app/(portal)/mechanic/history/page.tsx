import type { Metadata } from "next";
import { HistorySearch, type HistoryRow } from "@/components/mechanic/HistorySearch";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getServiceOfferings } from "@/lib/data/catalog";
import { getWorkOrders } from "@/lib/data/ops";
import { workOrderTotal } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Service history" };

export default async function MechanicHistoryPage() {
  const user = await requireRole("mechanic", "/mechanic");
  // Organisation-wide: completed work is shared reference for all mechanics of the business.
  const [orders, offerings] = await Promise.all([getWorkOrders({ organizationId: user.organizationId }), getServiceOfferings()]);
  const rows: HistoryRow[] = orders
    .filter((w) => w.status === "completed")
    .map((w) => ({
      id: w.id,
      number: w.number,
      date: w.scheduledFor,
      customerName: w.customerName,
      vehicle: w.vehicle,
      services: w.serviceIds.map((s) => offerings.find((o) => o.id === s)?.name ?? s).join(", "),
      mechanicName: w.mechanicName ?? "Unassigned",
      mileage: w.mileage,
      total: workOrderTotal(w),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Service history" description="Completed work orders across your business." />
      <Panel bodyClassName="p-4 sm:p-5">
        <HistorySearch rows={rows} />
      </Panel>
    </>
  );
}
