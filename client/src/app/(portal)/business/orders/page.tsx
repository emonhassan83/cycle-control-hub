import type { Metadata } from "next";
import { OrdersClient, type OrderRow } from "@/components/business/OrdersClient";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBranches } from "@/lib/data/catalog";
import { getOrders, lookups } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const { user, scope } = await getBizScope();
  const [orders, allBranches] = await Promise.all([getOrders(scope), getBranches()]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const rows: OrderRow[] = orders
    .map((o) => ({
      id: o.id,
      number: o.number,
      customerName: o.customerName,
      branchId: o.branchId,
      branchName: lookups.branch(o.branchId)?.city ?? o.branchId,
      createdAt: o.createdAt,
      fulfilment: o.fulfilment,
      status: o.status,
      items: o.items.map(({ name, quantity, unitPrice }) => ({ name, quantity, unitPrice })),
      subtotal: o.subtotal,
      tax: o.tax,
      shipping: o.shipping,
      total: o.total,
      refunded: 0,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.number.localeCompare(a.number));

  return (
    <>
      <PageHeader title="Orders" description="Parts, gear and accessory orders for your branches. Select an order to fulfil or refund it." />
      <Panel bodyClassName="p-4">
        <OrdersClient rows={rows} branches={branches.map((b) => ({ value: b.id, label: b.city }))} />
      </Panel>
    </>
  );
}
