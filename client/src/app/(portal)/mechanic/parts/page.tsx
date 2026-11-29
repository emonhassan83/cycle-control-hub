import type { Metadata } from "next";
import { PartsRequests } from "@/components/mechanic/PartsRequests";
import { PageHeader } from "@/components/portal/ui";
import { getProducts } from "@/lib/data/catalog";
import { getWorkOrders } from "@/lib/data/ops";
import { getPartsRequests, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Parts requests" };

export default async function MechanicPartsPage() {
  const user = await requireRole("mechanic", "/mechanic");
  const scope = { organizationId: user.organizationId, mechanicId: user.id };
  const [requests, products, jobs] = await Promise.all([getPartsRequests(scope), getProducts(), getWorkOrders(scope)]);

  return (
    <>
      <PageHeader title="Parts requests" description="Request parts for your jobs from the parts desk." />
      <PartsRequests
        initial={requests
          .map((r) => ({ id: r.id, name: r.name, quantity: r.quantity, workOrderNumber: r.workOrderNumber, urgency: r.urgency, status: r.status, createdAt: r.createdAt }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
        products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku }))}
        jobs={jobs.filter((j) => j.status !== "completed" && j.status !== "cancelled").map((j) => ({ id: j.id, number: j.number, vehicle: j.vehicle }))}
        today={MOCK_TODAY}
      />
    </>
  );
}
