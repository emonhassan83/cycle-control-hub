import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/portal/ui";
import { FleetBoard } from "@/components/staff/FleetBoard";
import { StockTable } from "@/components/staff/StockTable";
import { getStaffStock, getStaffUnits } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Inventory" };

export default async function StaffInventoryPage() {
  await requireRole("staff", "/staff");
  const [units, stock] = await Promise.all([getStaffUnits(), getStaffStock()]);
  const rows = [...stock].sort(
    (a, b) => Number(b.onHand - b.reserved <= b.reorderPoint) - Number(a.onHand - a.reserved <= a.reorderPoint) || a.name.localeCompare(b.name),
  );
  const lowCount = rows.filter((r) => r.onHand - r.reserved <= r.reorderPoint).length;

  return (
    <>
      <PageHeader title="Inventory" description="Rental fleet status and parts stock for your branch." />
      <section aria-labelledby="units-h" className="mb-8">
        <h2 id="units-h" className="mb-3 text-[15px] font-bold">Units</h2>
        <FleetBoard units={units} />
      </section>
      <Panel title="Parts stock" description={`${lowCount} item${lowCount === 1 ? "" : "s"} at or below reorder point`} bodyClassName="p-2 sm:p-4">
        <StockTable rows={rows} />
      </Panel>
    </>
  );
}
