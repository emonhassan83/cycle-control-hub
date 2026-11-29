"use client";

import { useMemo, useState } from "react";
import { Segmented } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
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
}

/** 0 new, 1 picked, 2 packed, 3 ready/shipped, 4 handed over/delivered, -1 not actionable. */
const initialStage = (status: string) =>
  status === "paid" ? 0 : status === "processing" ? 1 : status === "ready_for_pickup" || status === "shipped" ? 3 : status === "delivered" ? 4 : -1;

const stageLabel = ["New", "Picked", "Packed", "Ready", "Done"];

const actionLabel = (stage: number, f: "ship" | "pickup") =>
  stage === 0 ? "Pick items" : stage === 1 ? "Mark packed" : stage === 2 ? (f === "pickup" ? "Mark ready for pickup" : "Mark shipped") : stage === 3 && f === "pickup" ? "Hand over to customer" : null;

const statusFor = (stage: number, f: "ship" | "pickup", original: string) =>
  stage < 0 ? original : stage === 0 ? "paid" : stage <= 2 ? "processing" : stage === 3 ? (f === "pickup" ? "ready_for_pickup" : "shipped") : "delivered";

export function OrderBoard({ orders }: { orders: FulfilOrder[] }) {
  const [stages, setStages] = useState<Record<string, number>>(() => Object.fromEntries(orders.map((o) => [o.id, initialStage(o.status)])));
  const [filter, setFilter] = useState("todo");

  const view = useMemo(
    () =>
      orders.filter((o) => {
        const s = stages[o.id];
        if (filter === "todo") return s >= 0 && s <= 2;
        if (filter === "ready") return s === 3;
        if (filter === "done") return s === 4;
        return true;
      }),
    [orders, stages, filter],
  );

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
            const stage = stages[o.id];
            const label = stage >= 0 ? actionLabel(stage, o.fulfilment) : null;
            return (
              <li key={o.id} className="rounded-md border border-line bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{o.number} <span className="font-normal text-muted">· {o.customerName}</span></p>
                    <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o.fulfilment === "pickup" ? "Store pickup" : "Ship to customer"} · {formatPrice(o.total, { cents: true })}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {stage >= 1 && stage <= 2 && <span className="text-xs text-muted">{stageLabel[stage]}</span>}
                    <StatusTag status={statusFor(stage, o.fulfilment, o.status)} />
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {o.items.map((i) => (
                    <li key={i.name}>{i.quantity} × {i.name}</li>
                  ))}
                </ul>
                {label && (
                  <Button variant={stage === 3 ? "ink" : "brass"} size="lg" className="mt-4 w-full sm:w-auto" onClick={() => setStages((s) => ({ ...s, [o.id]: stage + 1 }))}>
                    {label}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
