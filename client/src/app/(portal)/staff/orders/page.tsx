import type { Metadata } from "next";
import { PageHeader } from "@/components/portal/ui";
import { OrderBoard, type FulfilOrder } from "@/components/staff/OrderBoard";
import { getOrders } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Orders & fulfilment" };

export default async function StaffOrdersPage() {
  const user = await requireRole("staff", "/staff");
  const orders = await getOrders({ organizationId: user.organizationId, branchIds: user.branchIds });
  const rows: FulfilOrder[] = orders
    .map((o) => ({
      id: o.id,
      number: o.number,
      customerName: o.customerName,
      createdAt: o.createdAt,
      fulfilment: o.fulfilment,
      status: o.status,
      total: o.total,
      items: o.items.map((i) => ({ name: i.name, quantity: i.quantity })),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader title="Orders & fulfilment" description="Pick, pack and hand over orders for your branch." />
      <OrderBoard orders={rows} />
    </>
  );
}
