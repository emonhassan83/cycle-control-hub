import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { ScanPanel } from "@/components/staff/ScanPanel";
import { getBookings, lookups } from "@/lib/data/ops";
import { MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Handover & returns" };

export default async function StaffHandoverPage() {
  const user = await requireRole("staff", "/staff");
  const bookings = await getBookings({ organizationId: user.organizationId, branchIds: user.branchIds });

  const queue = bookings
    .filter((b) => (b.status === "confirmed" && b.start <= addWindow(MOCK_TODAY)) || b.status === "checked_out")
    .map((b) => {
      const m = lookups.model(b.modelId);
      const mode = b.status === "confirmed" ? "pickup" : "return";
      const date = mode === "pickup" ? b.start : b.end;
      return { b, mode, date, bike: m ? `${m.make} ${m.model}` : b.modelId, overdue: mode === "return" && b.end < MOCK_TODAY };
    })
    .sort((x, y) => x.date.localeCompare(y.date));

  return (
    <>
      <PageHeader title="Handover & returns" description="Pickups and returns due soon. Open one to run the digital checklist." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Queue" className="lg:col-span-2" bodyClassName="p-2 sm:p-3">
          {queue.length === 0 ? (
            <p className="p-3 text-sm text-muted">No pickups or returns waiting.</p>
          ) : (
            <ul className="divide-y divide-line">
              {queue.map(({ b, mode, date, bike, overdue }) => (
                <li key={b.id}>
                  <Link href={`/staff/handover/${b.reference}`} className="flex min-h-16 items-center gap-3 rounded-sm px-3 py-3 hover:bg-bone">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {b.reference}
                        <StatusTag status={mode === "pickup" ? "confirmed" : "checked_out"} label={mode === "pickup" ? "Pickup" : overdue ? "Return (overdue)" : "Return"} />
                      </span>
                      <span className="block truncate text-xs text-muted">{b.customerName} · {bike}</span>
                    </span>
                    <span className="text-right text-xs text-muted">
                      {date === MOCK_TODAY ? "Today" : formatDate(date, { month: "short", day: "numeric" })}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Scan QR" description="Customer pickup pass">
          <ScanPanel knownRefs={bookings.map((b) => b.reference)} />
        </Panel>
      </div>
    </>
  );
}

/** Pickups up to two days ahead stay in the queue. */
function addWindow(today: string) {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
}
