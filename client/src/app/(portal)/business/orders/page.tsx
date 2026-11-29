import type { Metadata } from "next";
import { OrdersClient } from "@/components/business/OrdersClient";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getOrderRows } from "@/lib/data/business";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const { rows, branches } = await getOrderRows();
  return (
    <>
      <PageHeader title="Orders" description="Parts, gear and accessory orders for your branches. Select an order to fulfil or refund it." />
      <Panel bodyClassName="p-4">
        <OrdersClient rows={rows} branches={branches} />
      </Panel>
    </>
  );
}
