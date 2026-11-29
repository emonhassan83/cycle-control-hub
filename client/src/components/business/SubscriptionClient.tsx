"use client";

import { Button, Modal, Progress, Radio, Segmented } from "antd";
import { Check } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { billingPortalAction, subscribeAction } from "@/lib/actions/business";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { DataTable, useExec } from "./kit";

export interface PlanCard {
  id: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  tagline: string;
  features: string[];
  commissionBps: number;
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
  hasSubscription,
  status,
  renewsOn,
  usage,
  billing,
}: {
  plans: PlanCard[];
  currentPlanId: string;
  hasSubscription: boolean;
  status: string;
  renewsOn: string;
  usage: Usage[];
  billing: BillingRow[];
}) {
  const { busy, exec } = useExec();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(currentPlanId);
  const [interval, setIntervalValue] = useState<"month" | "year">("month");
  const current = plans.find((p) => p.id === currentPlanId);
  const target = plans.find((p) => p.id === pick);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Current plan" className="lg:col-span-1" action={hasSubscription ? <StatusTag status={status === "active" ? "active" : status} /> : <StatusTag status="none" label="No paid plan" />}>
          <p className="display text-3xl">{current?.name ?? "Starter"}</p>
          <p className="tabular mt-1 text-sm text-muted">
            {current ? `${formatPrice(current.priceMonthly)} / month` : ""}
            {renewsOn ? ` · renews ${formatDate(renewsOn)}` : ""}
          </p>
          {!hasSubscription && <p className="mt-2 text-xs text-muted">You have no active subscription yet. Choose a plan to start billing.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button type="primary" onClick={() => { setPick(currentPlanId); setOpen(true); }}>{hasSubscription ? "Change plan" : "Choose a plan"}</Button>
            <Button loading={busy} disabled={!hasSubscription} onClick={() => exec(() => billingPortalAction())}>Manage billing</Button>
          </div>
        </Panel>
        <Panel title="Usage" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {usage.map((u) => {
              const pct = u.limit ? Math.round((u.used / u.limit) * 100) : 0;
              return (
                <div key={u.label}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">{u.label}</p>
                  <p className="tabular mt-1 text-2xl font-bold">{u.used}{u.limit && <span className="text-base font-medium text-muted"> / {u.limit}</span>}</p>
                  {u.limit ? <Progress percent={pct} showInfo={false} status={pct >= 90 ? "exception" : "normal"} size="small" /> : <p className="mt-2 text-xs text-muted">No limit on your plan</p>}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Plans">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <article key={p.id} className={cn("rounded-md border p-5", p.id === currentPlanId ? "border-brass bg-brass-soft/40" : "border-line")}>
              <h3 className="text-[15px] font-bold">{p.name} {p.id === currentPlanId && <span className="ml-1 text-xs font-semibold text-brass-strong">Current</span>}</h3>
              <p className="tabular mt-1 text-2xl font-bold">{formatPrice(p.priceMonthly)}<span className="text-sm font-medium text-muted"> /mo</span></p>
              <p className="mt-1 text-xs text-muted">{p.tagline} · {(p.commissionBps / 100).toFixed(0)}% commission</p>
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
          emptyText="No plan invoices yet."
          columns={[
            { title: "Invoice", dataIndex: "number", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.description}</div></div> },
            { title: "Date", dataIndex: "issuedAt", render: (v: string) => formatDate(v) },
            { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v, { cents: true })}</span> },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          ]}
        />
      </Panel>

      <Modal
        title={hasSubscription ? "Change plan" : "Choose a plan"}
        open={open}
        okText={target ? `Subscribe to ${target.name}` : "Subscribe"}
        okButtonProps={{ disabled: !target || hasSubscription }}
        confirmLoading={busy}
        onCancel={() => setOpen(false)}
        onOk={async () => {
          if (!target) return;
          const r = await exec(() => subscribeAction(target.id, interval), `Subscribed to ${target.name}.`);
          if (r.ok) setOpen(false);
        }}
      >
        <Segmented className="mb-4" value={interval} onChange={(v) => setIntervalValue(v as "month" | "year")} options={[{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }]} />
        <Radio.Group className="flex flex-col gap-3" value={pick} onChange={(e) => setPick(e.target.value)}>
          {plans.map((p) => (
            <Radio key={p.id} value={p.id}><b>{p.name}</b> <span className="text-muted">{formatPrice(interval === "year" ? p.priceYearly : p.priceMonthly)}/{interval === "year" ? "yr" : "mo"} · {p.tagline}</span></Radio>
          ))}
        </Radio.Group>
        {hasSubscription && <p className="mt-4 text-xs text-muted">You already have a subscription. Use Manage billing to switch plans.</p>}
      </Modal>
    </div>
  );
}
