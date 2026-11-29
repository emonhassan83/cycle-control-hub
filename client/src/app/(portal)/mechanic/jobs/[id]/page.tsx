import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobWorkspace } from "@/components/mechanic/JobWorkspace";
import { PageHeader } from "@/components/portal/ui";
import { getJob, getPartOptions } from "@/lib/data/mechanic";
import { requireRole } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Job" };

export default async function MechanicJobPage({ params }: Props) {
  const { id } = await params;
  await requireRole("mechanic", "/mechanic");
  // The API only returns jobs assigned to this mechanic; anything else is a 404.
  const job = await getJob(id);
  if (!job) notFound();
  const parts = await getPartOptions();

  return (
    <>
      <PageHeader title={job.number} crumbs={[{ label: "My jobs", href: "/mechanic" }, { label: job.number }]} description={`${job.vehicle} · ${job.customerName}`} />
      <JobWorkspace job={job} parts={parts} />
    </>
  );
}
