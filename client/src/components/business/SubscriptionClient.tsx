"use client";

import { App, Button, Modal, Progress, Radio } from "antd";
import { Check } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { DataTable } from "./kit";

export interface PlanCard {
  id: string;
  name: string;
  priceMonthly: number;
  tagline: string;
  features: string[];
}
export interface BillingRow {
  id: string;
  number: string;
  description: string;
  amount: number;
  issuedAt: string;
  status: string;
}
export interface Usage {
  label: string;
  used: number;
  limit: number | null;
}

export function SubscriptionClient({
  plans,
  currentPlanId,
  renewsOn,
  usage,
  billing,
}: {
  plans: PlanCard[];
  currentPlanId: string;
  renewsOn: string;
  usage: Usage[];
  billing: BillingRow[];
}) {
  const { message } = App.useApp();
  const [planId, setPlanId] = useState(currentPlanId);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(currentPlanId);
  const current = plans.find((p) => p.id === planId)!;
  const target = plans.find((p) => p.id === pick)!;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel
          title="Current plan"
          className="lg:col-span-1"
          action={<StatusTag status="active" />}
        >
          <p className="display text-3xl">{current.name}</p>
          <p className="tabular mt-1 text-sm text-muted">{formatPrice(current.priceMonthly)} / month · renews {formatDate(renewsOn)}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button type="primary" onClick={() => { setPick(planId); setOpen(true); }}>Change plan</Button>
            <Button onClick={() => message.info("Stripe Customer Portal opens here once billing is connected (Phase 3).")}>Manage billing</Button>
          </div>
        </Panel>
        <Panel title="Usage vs limits" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {usage.map((u) => {
              const pct = u.limit ? Math.round((u.used / u.limit) * 100) : 0;
              return (
                <div key={u.label}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">{u.label}</p>
                  <p className="tabular mt-1 text-2xl font-bold">{u.used}<span className="text-base font-medium text-muted"> / {u.limit ?? "Unlimited"}</span></p>
                  {u.limit ? <Progress percent={pct} showInfo={false} status={pct >= 90 ? "exception" : "normal"} size="small" /> : <p className="mt-2 text-xs text-muted">No limit on this plan</p>}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Plans">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <article key={p.id} className={cn("rounded-md border p-5", p.id === planId ? "border-brass bg-brass-soft/40" : "border-line")}>
              <h3 className="text-[15px] font-bold">{p.name} {p.id === planId && <span className="ml-1 text-xs font-semibold text-brass-strong">Current</span>}</h3>
              <p className="tabular mt-1 text-2xl font-bold">{formatPrice(p.priceMonthly)}<span className="text-sm font-medium text-muted"> /mo</span></p>
              <p className="mt-1 text-xs text-muted">{p.tagline}</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" />{f}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="Billing history" bodyClassName="p-0">
        <DataTable<BillingRow>
          rowKey="id"
          dataSource={billing}
          emptyText="No invoices yet."
          columns={[
            { title: "Invoice", dataIndex: "number", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.description}</div></div> },
            { title: "Date", dataIndex: "issuedAt", render: (v: string) => formatDate(v) },
            { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v)}</span> },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          ]}
        />
      </Panel>

      <Modal
        title="Change plan"
        open={open}
        okText={pick === planId ? "Keep current plan" : `Switch to ${target.name}`}
        onCancel={() => setOpen(false)}
        onOk={() => {
          if (pick !== planId) {
            setPlanId(pick);
            message.success(`Plan changed to ${target.name}. Takes effect at the next renewal (mock).`);
          }
          setOpen(false);
        }}
      >
        <Radio.Group className="flex flex-col gap-3" value={pick} onChange={(e) => setPick(e.target.value)}>
          {plans.map((p) => (
            <Radio key={p.id} value={p.id}><b>{p.name}</b> <span className="text-muted">{formatPrice(p.priceMonthly)}/mo · {p.tagline}</span></Radio>
          ))}
        </Radio.Group>
        {target.priceMonthly < current.priceMonthly && <p className="mt-4 text-xs text-signal">Downgrading may disable features and requires usage to fit the new limits.</p>}
      </Modal>
    </div>
  );
}
