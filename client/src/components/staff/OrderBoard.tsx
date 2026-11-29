"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { App, Input, Segmented } from "antd";
import { ClientModal } from "@/components/portal/ClientModal";
import { StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { updateOrderStatus } from "@/lib/actions/staff";
import { formatDate, formatPrice } from "@/lib/utils";

export interface FulfilOrder {
  id: string;
  number: string;
  customerName: string;
  createdAt: string;
  fulfilment: "ship" | "pickup";
  status: string;
  total: number;
  items: { name: string; quantity: number }[];
  tracking?: { carrier: string; number: string };
}

type Next = "processing" | "shipped" | "ready_for_pickup" | "delivered";

/** Next fulfilment step for an order, or null when nothing is left for staff to do. */
function nextStep(o: FulfilOrder): { to: Next; label: string } | null {
  switch (o.status) {
    case "paid":
      return { to: "processing", label: "Start picking" };
    case "processing":
      return o.fulfilment === "pickup" ? { to: "ready_for_pickup", label: "Mark ready for pickup" } : { to: "shipped", label: "Mark shipped" };
    case "ready_for_pickup":
      return { to: "delivered", label: "Hand over to customer" };
    case "shipped":
      return { to: "delivered", label: "Mark delivered" };
    default:
      return null;
  }
}

const bucket = (s: string) => (s === "paid" || s === "processing" ? "todo" : s === "ready_for_pickup" || s === "shipped" ? "ready" : s === "delivered" ? "done" : "other");

export function OrderBoard({ orders }: { orders: FulfilOrder[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [filter, setFilter] = useState("todo");
  const [busy, setBusy] = useState<string | null>(null);
  const [shipping, setShipping] = useState<FulfilOrder | null>(null);
  const [carrier, setCarrier] = useState("");
  const [trackNo, setTrackNo] = useState("");

  const view = useMemo(() => orders.filter((o) => filter === "all" || bucket(o.status) === filter), [orders, filter]);

  const apply = async (o: FulfilOrder, to: Next, tracking?: { carrier: string; number: string }) => {
    setBusy(o.id);
    const res = await updateOrderStatus(o.id, to, tracking);
    setBusy(null);
    if (!res.ok) return message.error(res.error);
    message.success(`${o.number} updated`);
    setShipping(null);
    router.refresh();
  };

  return (
    <div>
      <Segmented
        className="mb-4 max-w-full overflow-x-auto"
        size="large"
        value={filter}
        onChange={(v) => setFilter(String(v))}
        options={[
          { value: "todo", label: "To fulfil" },
          { value: "ready", label: "Ready / shipped" },
          { value: "done", label: "Completed" },
          { value: "all", label: "All" },
        ]}
      />
      {view.length === 0 ? (
        <p className="rounded-md border border-dashed border-line p-10 text-center text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-3">
          {view.map((o) => {
            const step = nextStep(o);
            return (
              <li key={o.id} className="rounded-md border border-line bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{o.number} <span className="font-normal text-muted">· {o.customerName}</span></p>
                    <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o.fulfilment === "pickup" ? "Store pickup" : "Ship to customer"} · {formatPrice(o.total, { cents: true })}</p>
                    {o.tracking && <p className="text-xs text-muted">{o.tracking.carrier} · {o.tracking.number}</p>}
                  </div>
                  <StatusTag status={o.status} />
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {o.items.map((i, idx) => (
                    <li key={`${i.name}-${idx}`}>{i.quantity} × {i.name}</li>
                  ))}
                </ul>
                {step && (
                  <Button
                    variant={step.to === "delivered" ? "ink" : "brass"}
                    size="lg"
                    className="mt-4 w-full sm:w-auto"
                    disabled={busy === o.id}
                    onClick={() => {
                      if (step.to === "shipped") {
                        setCarrier("");
                        setTrackNo("");
                        setShipping(o);
                      } else apply(o, step.to);
                    }}
                  >
                    {step.label}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ClientModal
        title={shipping ? `Ship ${shipping.number}` : ""}
        open={!!shipping}
        onCancel={() => setShipping(null)}
        okText="Mark shipped"
        confirmLoading={!!busy}
        okButtonProps={{ disabled: !carrier.trim() || !trackNo.trim() }}
        onOk={() => shipping && apply(shipping, "shipped", { carrier: carrier.trim(), number: trackNo.trim() })}
        destroyOnHidden
      >
        <div className="space-y-3 pt-2">
          <Input size="large" placeholder="Carrier (e.g. UPS)" value={carrier} onChange={(e) => setCarrier(e.target.value)} aria-label="Carrier" />
          <Input size="large" placeholder="Tracking number" value={trackNo} onChange={(e) => setTrackNo(e.target.value)} aria-label="Tracking number" />
        </div>
      </ClientModal>
    </div>
  );
}
