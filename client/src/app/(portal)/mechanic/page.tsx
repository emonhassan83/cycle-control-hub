import type { Metadata } from "next";
import { jobColumns } from "@/components/mechanic/columns";
import { JobBoard } from "@/components/mechanic/JobBoard";
import { PageHeader, StatCard } from "@/components/portal/ui";
import { getWorkOrders } from "@/lib/data/ops";
import { MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My jobs" };

export default async function MechanicJobsPage() {
  const user = await requireRole("mechanic", "/mechanic");
  const all = await getWorkOrders({ organizationId: user.organizationId, mechanicId: user.id });
  const jobs = all
    .filter((w) => (jobColumns as readonly string[]).includes(w.status))
    .map((w) => ({ id: w.id, number: w.number, vehicle: w.vehicle, customerName: w.customerName, priority: w.priority, due: w.scheduledFor, status: w.status }));

  return (
    <>
      <PageHeader title="My jobs" description={`Assigned to ${user.name}`} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Open jobs" value={jobs.length} />
        <StatCard label="Due today" value={jobs.filter((j) => j.due === MOCK_TODAY).length} />
        <StatCard label="Awaiting parts" value={jobs.filter((j) => j.status === "awaiting_parts").length} />
        <StatCard label="In QC / ready" value={jobs.filter((j) => j.status === "quality_check" || j.status === "ready").length} />
      </div>
      <JobBoard jobs={jobs} today={MOCK_TODAY} />
    </>
  );
}
