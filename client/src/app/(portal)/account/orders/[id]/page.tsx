import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { OrderActions } from "@/components/account/OrderActions";
import { Media } from "@/components/media/Media";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { getOrders, lookups } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";
import { cn, formatDate, formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Order ${id}` };
}

export default async function AccountOrderDetailPage({ params }: Props) {
  const { id } = await params;
  const user = await requireRole("customer", "/account");
  const order = (await getOrders({ customerId: user.id })).find((o) => o.id === id);
  if (!order) notFound();

  const steps =
    order.fulfilment === "pickup"
      ? ["Order placed", "Payment confirmed", "Preparing", "Ready for pickup", "Collected"]
      : ["Order placed", "Payment confirmed", "Preparing", "Shipped", "Delivered"];
  const reached: Record<string, number> = { pending_payment: 0, paid: 1, processing: 2, ready_for_pickup: 3, shipped: 3, delivered: 4, partially_refunded: 4, refunded: 4, cancelled: 0 };
  const idx = reached[order.status] ?? 0;
  const cancelled = order.status === "cancelled";

  return (
    <>
      <PageHeader
        title={order.number}
        crumbs={[{ label: "Orders", href: "/account/orders" }, { label: order.number }]}
        description={<span className="flex items-center gap-2">Placed {formatDate(order.createdAt)} <StatusTag status={order.status} /></span>}
        actions={<OrderActions number={order.number} items={order.items.map((i) => ({ name: i.name }))} canReturn={order.status === "delivered"} />}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Tracking">
            {cancelled ? (
              <p className="text-sm text-muted">This order was cancelled.</p>
            ) : (
              <ol className="space-y-4">
                {steps.map((s, i) => (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    <span className={cn("flex h-6 w-6 items-center justify-center rounded-full", i <= idx ? "bg-trail text-white" : "border border-line text-muted")}>
                      {i <= idx ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-2.5 w-2.5" />}
                    </span>
                    <span className={i <= idx ? "font-medium" : "text-muted"}>{s}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Items">
            <ul className="divide-y divide-line">
              {order.items.map((i) => {
                const p = lookups.product(i.productId);
                return (
                  <li key={i.productId} className="flex items-center gap-4 py-3">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-sm">{p && <Media mediaKey={p.media} sizes="64px" />}</div>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-semibold">{i.name}</p>
                      <p className="text-xs text-muted">{i.quantity} × {formatPrice(i.unitPrice, { cents: true })}</p>
                    </div>
                    <span className="tabular text-sm font-semibold">{formatPrice(i.quantity * i.unitPrice, { cents: true })}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
        <Panel title="Summary" className="h-fit">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular">{formatPrice(order.subtotal, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd className="tabular">{formatPrice(order.tax, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd className="tabular">{order.shipping ? formatPrice(order.shipping, { cents: true }) : "Free"}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(order.total, { cents: true })}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-muted">{order.fulfilment === "pickup" ? `Pickup at ${lookups.branch(order.branchId)?.name ?? "branch"}` : "Shipped to your address"}</p>
        </Panel>
      </div>
    </>
  );
}
