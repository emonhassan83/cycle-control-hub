import type { Metadata } from "next";
import Link from "next/link";
import { ServiceJobActions } from "@/components/account/ServiceJobActions";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { dollars, toWorkOrder } from "@/lib/api/mappers";
import { getMyServiceBookings } from "@/lib/data/account";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Service" };

export default async function AccountServicePage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const [{ payment }] = await Promise.all([searchParams, requireRole("customer", "/account")]);
  const raw = await getMyServiceBookings();

  const groups = [
    { title: "Upcoming", match: (s: string) => s === "requested" || s === "scheduled" },
    { title: "In progress", match: (s: string) => ["inspecting", "awaiting_parts", "in_progress", "quality_check", "ready"].includes(s) },
    { title: "History", match: (s: string) => s === "completed" || s === "cancelled" },
  ];
  const jobs = raw.map((r) => ({ r, w: toWorkOrder(r) }));

  return (
    <>
      <PageHeader
        title="Service"
        description="Your workshop jobs, from booking to invoice."
        actions={<Link href="/service" className={buttonClass({ variant: "brass" })}>Book a service</Link>}
      />
      {payment && <p role="status" className="mb-4 rounded-md border border-trail/40 bg-trail-soft p-3 text-sm text-trail">Payment received. Thank you.</p>}
      <div className="space-y-6">
        {groups.map((g) => {
          const list = jobs.filter(({ w }) => g.match(w.status)).sort((a, b) => b.w.scheduledFor.localeCompare(a.w.scheduledFor));
          return (
            <Panel key={g.title} title={g.title} description={`${list.length} job${list.length === 1 ? "" : "s"}`} bodyClassName="p-2 sm:p-3">
              {list.length === 0 ? (
                <p className="p-3 text-sm text-muted">Nothing here.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map(({ r, w }) => {
                    const names = ((r.serviceIds ?? []) as { name: string; priceFrom?: number }[]).map((s) => s.name).join(", ");
                    const total = dollars(r.total || r.estimate || 0);
                    const unpaid = r.paymentStatus === "unpaid" && total > 0 && w.status !== "cancelled";
                    return (
                      <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-2 py-3">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                            {w.number} · {w.vehicle} <StatusTag status={w.status} />
                            {r.paymentStatus === "paid" && <StatusTag status="paid" />}
                          </p>
                          <p className="text-xs text-muted">
                            {names} · {r.branchId?.name} · {formatDate(w.scheduledFor)}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-right text-sm">
                          <span className="tabular font-semibold">
                            {total > 0 ? formatPrice(total, { cents: true }) : "Quote pending"}
                            {total > 0 && w.status !== "completed" && <span className="block text-xs font-normal text-muted">Estimate</span>}
                          </span>
                          <ServiceJobActions id={w.id} canCancel={w.status === "requested" || w.status === "scheduled"} canPay={unpaid} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
