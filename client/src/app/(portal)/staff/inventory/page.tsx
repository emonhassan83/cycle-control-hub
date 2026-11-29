import type { Metadata } from "next";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { StockTable, type StockRow } from "@/components/staff/StockTable";
import { getInventoryUnits, getStockLevels, lookups } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Inventory" };

const columns = ["available", "rented", "reserved", "maintenance"] as const;

export default async function StaffInventoryPage() {
  const user = await requireRole("staff", "/staff");
  const scope = { organizationId: user.organizationId, branchIds: user.branchIds };
  const [units, levels] = await Promise.all([getInventoryUnits(scope), getStockLevels(scope)]);

  const stockRows: StockRow[] = levels
    .map((l) => {
      const p = lookups.product(l.productId);
      return { productId: l.productId, name: p?.name ?? l.productId, sku: p?.sku ?? "", onHand: l.onHand, reserved: l.reserved, reorderPoint: l.reorderPoint };
    })
    .sort((a, b) => Number(b.onHand - b.reserved <= b.reorderPoint) - Number(a.onHand - a.reserved <= a.reorderPoint) || a.name.localeCompare(b.name));
  const lowCount = stockRows.filter((r) => r.onHand - r.reserved <= r.reorderPoint).length;

  return (
    <>
      <PageHeader title="Inventory" description="Rental fleet status and parts stock for your branch." />

      <section aria-labelledby="units-h" className="mb-8">
        <h2 id="units-h" className="mb-3 text-[15px] font-bold">Units</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {columns.map((status) => {
            const list = units.filter((u) => u.status === status);
            return (
              <div key={status} className="rounded-md border border-line bg-white">
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <StatusTag status={status} />
                  <span className="tabular text-sm font-bold">{list.length}</span>
                </div>
                <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                  {list.length === 0 && <li className="px-4 py-3 text-xs text-muted">None</li>}
                  {list.map((u) => {
                    const m = lookups.model(u.modelId);
                    return (
                      <li key={u.id} className="px-4 py-2.5 text-sm">
                        <span className="font-medium">{m ? `${m.make} ${m.model}` : u.modelId}</span>
                        <span className="block text-xs text-muted">{u.plate} · {u.mileage.toLocaleString()} mi</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <Panel title="Parts stock" description={`${lowCount} item${lowCount === 1 ? "" : "s"} at or below reorder point`} bodyClassName="p-2 sm:p-4">
        <StockTable rows={stockRows} />
      </Panel>
    </>
  );
}
