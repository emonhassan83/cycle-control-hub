import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobWorkspace } from "@/components/mechanic/JobWorkspace";
import { PageHeader } from "@/components/portal/ui";
import { getProducts, getServiceOfferings } from "@/lib/data/catalog";
import { getWorkOrder } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Job ${id}` };
}

export default async function MechanicJobPage({ params }: Props) {
  const { id } = await params;
  const user = await requireRole("mechanic", "/mechanic");
  const job = await getWorkOrder(id);
  // Scoping: a mechanic can only open jobs assigned to them within their organisation.
  if (!job || job.organizationId !== user.organizationId || job.mechanicId !== user.id) notFound();

  const [products, offerings] = await Promise.all([getProducts(), getServiceOfferings()]);

  return (
    <>
      <PageHeader title={job.number} crumbs={[{ label: "My jobs", href: "/mechanic" }, { label: job.number }]} description={`${job.vehicle} · ${job.customerName}`} />
      <JobWorkspace
        job={{
          number: job.number,
          vehicle: job.vehicle,
          mileage: job.mileage,
          customerName: job.customerName,
          complaint: job.complaint,
          services: job.serviceIds.map((s) => offerings.find((o) => o.id === s)?.name ?? s),
          status: job.status,
          priority: job.priority,
          scheduledFor: job.scheduledFor,
          partsUsed: job.partsUsed,
          laborHours: job.laborHours,
          laborRate: job.laborRate,
          notes: job.notes,
          checklist: job.checklist,
          photos: job.photos,
        }}
        products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, price: p.price }))}
        author={user.name}
      />
    </>
  );
}
