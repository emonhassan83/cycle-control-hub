import type { Metadata } from "next";
import { PartsRequests, type RequestRow } from "@/components/mechanic/PartsRequests";
import { PageHeader } from "@/components/portal/ui";
import { getMyJobs } from "@/lib/data/mechanic";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Parts requests" };

export default async function MechanicPartsPage() {
  await requireRole("mechanic", "/mechanic");
  const jobs = await getMyJobs();
  // No parts-request API yet: show the jobs blocked on parts, with what is already allocated.
  const rows: RequestRow[] = jobs
    .filter((j) => j.status === "awaiting_parts")
    .map((j) => ({
      id: j.id,
      number: j.number,
      vehicle: j.vehicle,
      scheduledFor: j.scheduledFor,
      allocated: j.partsUsed.map((p) => `${p.quantity} × ${p.name}`).join(", "),
      lastNote: j.notes.at(-1)?.text ?? "",
    }));
  return (
    <>
      <PageHeader title="Parts requests" description="Jobs waiting on parts." />
      <PartsRequests rows={rows} />
    </>
  );
}
