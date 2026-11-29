import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { getServiceOfferings } from "@/lib/data/catalog";
import { getWorkOrders, lookups } from "@/lib/data/ops";
import { workOrderTotal } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Service" };

export default async function AccountServicePage() {
  const user = await requireRole("customer", "/account");
  const [orders, offerings] = await Promise.all([getWorkOrders({ customerId: user.id }), getServiceOfferings()]);

  const groups = [
    { title: "Upcoming", match: (s: string) => s === "requested" || s === "scheduled" },
    { title: "In progress", match: (s: string) => ["inspecting", "awaiting_parts", "in_progress", "quality_check", "ready"].includes(s) },
    { title: "History", match: (s: string) => s === "completed" || s === "cancelled" },
  ];

  return (
    <>
      <PageHeader
        title="Service"
        description="Your workshop jobs, from booking to invoice."
        actions={<Link href="/service" className={buttonClass({ variant: "brass" })}>Book a service</Link>}
      />
      <div className="space-y-6">
        {groups.map((g) => {
          const list = orders.filter((w) => g.match(w.status)).sort((a, b) => b.scheduledFor.localeCompare(a.scheduledFor));
          return (
            <Panel key={g.title} title={g.title} description={`${list.length} job${list.length === 1 ? "" : "s"}`} bodyClassName="p-2 sm:p-3">
              {list.length === 0 ? (
                <p className="p-3 text-sm text-muted">Nothing here.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-2 py-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{w.number} · {w.vehicle} <StatusTag status={w.status} /></p>
                        <p className="text-xs text-muted">
                          {w.serviceIds.map((s) => offerings.find((o) => o.id === s)?.name ?? s).join(", ")} · {lookups.branch(w.branchId)?.name} · {formatDate(w.scheduledFor)}
                        </p>
                      </div>
                      <div className="text-right text-sm">
                        <span className="tabular font-semibold">{w.status === "completed" ? formatPrice(workOrderTotal(w), { cents: true }) : "Estimate " + formatPrice(workOrderTotal(w) || offerings.find((o) => o.id === w.serviceIds[0])?.priceFrom || 0, { cents: true })}</span>
                        {w.status === "completed" && <span className="block text-xs text-muted">Invoice total</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
