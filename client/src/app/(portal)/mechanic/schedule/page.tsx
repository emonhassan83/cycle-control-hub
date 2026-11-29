import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatusTag } from "@/components/portal/ui";
import { getWorkOrders } from "@/lib/data/ops";
import { addDays, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Schedule" };

export default async function MechanicSchedulePage() {
  const user = await requireRole("mechanic", "/mechanic");
  const jobs = (await getWorkOrders({ organizationId: user.organizationId, mechanicId: user.id })).filter(
    (w) => w.status !== "completed" && w.status !== "cancelled",
  );
  const days = Array.from({ length: 7 }, (_, i) => addDays(MOCK_TODAY, i));
  const earlier = jobs.filter((j) => j.scheduledFor < MOCK_TODAY);

  const jobLink = (j: (typeof jobs)[number]) => (
    <Link key={j.id} href={`/mechanic/jobs/${j.id}`} className="block rounded-md border border-line bg-white p-3 hover:shadow-md">
      <span className="flex items-center justify-between gap-2 text-sm font-bold">{j.number}<StatusTag status={j.status} /></span>
      <span className="mt-1 block text-xs">{j.vehicle}</span>
      <span className="block text-xs text-muted">{j.customerName}</span>
    </Link>
  );

  return (
    <>
      <PageHeader title="Schedule" description="Your assigned jobs for the next 7 days." />
      {earlier.length > 0 && (
        <section className="mb-6 rounded-md border border-signal/30 bg-signal-soft/40 p-4">
          <h2 className="mb-2 text-sm font-bold text-signal">Earlier and still open</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{earlier.map(jobLink)}</div>
        </section>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((d) => {
          const list = jobs.filter((j) => j.scheduledFor === d);
          return (
            <section key={d} aria-label={formatDate(d)} className={cn("rounded-md border p-2", d === MOCK_TODAY ? "border-brass bg-brass-soft/30" : "border-line bg-bone/60")}>
              <h2 className="px-1 py-1 text-xs font-bold uppercase tracking-wide">
                {formatDate(d, { weekday: "short", month: "short", day: "numeric" })}
                {d === MOCK_TODAY && <span className="ml-1 text-brass-strong">· Today</span>}
              </h2>
              <div className="min-h-16 space-y-2">
                {list.length === 0 ? <p className="px-1 py-3 text-xs text-muted">Free</p> : list.map(jobLink)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
