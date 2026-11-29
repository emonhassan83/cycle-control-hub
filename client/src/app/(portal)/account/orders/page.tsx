import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { EmptyState } from "@/components/ui/primitives";
import { getMyOrders } from "@/lib/data/account";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

export default async function AccountOrdersPage() {
  await requireRole("customer", "/account");
  const orders = await getMyOrders();

  return (
    <>
      <PageHeader title="Orders" description="Parts, gear and accessories you have ordered." />
      {orders.length === 0 ? (
        <EmptyState title="No orders yet" description="Your orders will show up here." />
      ) : (
        <Panel bodyClassName="overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Order</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Items</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-bone/50">
                  <td className="px-5 py-3">
                    <Link href={`/account/orders/${o.id}`} className="font-semibold hover:text-brass-strong">
                      {o.number}
                    </Link>
                  </td>
                  <td className="px-5 py-3">{formatDate(o.createdAt)}</td>
                  <td className="px-5 py-3">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td className="px-5 py-3">
                    <StatusTag status={o.status} />
                  </td>
                  <td className="tabular px-5 py-3 text-right">{formatPrice(o.total, { cents: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </>
  );
}
