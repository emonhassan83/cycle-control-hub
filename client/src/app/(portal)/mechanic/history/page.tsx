import type { Metadata } from "next";
import { HistorySearch, type HistoryRow } from "@/components/mechanic/HistorySearch";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getMyJobs } from "@/lib/data/mechanic";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Service history" };

export default async function MechanicHistoryPage() {
  await requireRole("mechanic", "/mechanic");
  const jobs = await getMyJobs();
  const rows: HistoryRow[] = jobs
    .filter((w) => w.status === "completed")
    .map((w) => ({
      id: w.id,
      number: w.number,
      date: w.completedAt || w.scheduledFor,
      customerName: w.customerName,
      vehicle: w.vehicle,
      services: w.services.join(", "),
      mechanicName: w.mechanicName,
      mileage: w.mileage,
      total: w.total,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Service history" description="Work orders you have completed." />
      <Panel bodyClassName="p-4 sm:p-5">
        <HistorySearch rows={rows} />
      </Panel>
    </>
  );
}
