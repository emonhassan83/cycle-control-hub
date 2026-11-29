"use client";

import { useState } from "react";
import { App, Modal, Radio } from "antd";
import { Check } from "lucide-react";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { formatDate, formatPrice } from "@/lib/utils";
import type { Plan } from "@/types";

export function MembershipView({ plans, currentId, points, history }: { plans: Plan[]; currentId: string; points: number; history: { id: string; date: string; label: string; points: number }[] }) {
  const { message } = App.useApp();
  const [currentPlan, setCurrentPlan] = useState(currentId);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(currentId);
  const plan = plans.find((p) => p.id === currentPlan)!;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Panel title="Current plan" action={<Button variant="outline" size="sm" onClick={() => { setPick(currentPlan); setOpen(true); }}>Change plan</Button>}>
          <p className="display text-3xl">{plan.name}</p>
          <p className="text-sm text-muted">{plan.priceMonthly === 0 ? "Free" : `${formatPrice(plan.priceMonthly, { cents: true })}/month`} · {plan.tagline}</p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" /> {f}</li>
            ))}
          </ul>
        </Panel>
        <Panel title="Points history" bodyClassName="p-2 sm:p-3">
          <ul className="divide-y divide-line">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 px-2 py-3 text-sm">
                <span>{h.label}<span className="block text-xs text-muted">{formatDate(h.date)}</span></span>
                <span className={h.points < 0 ? "tabular font-semibold text-signal" : "tabular font-semibold text-trail"}>{h.points > 0 ? "+" : ""}{h.points}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Loyalty points" className="h-fit">
        <p className="tabular text-4xl font-bold">{points.toLocaleString()}</p>
        <p className="mt-1 text-sm text-muted">500 points = $25 parts credit. Rider+ earns 2x points.</p>
      </Panel>

      <Modal
        title="Change plan"
        open={open}
        onCancel={() => setOpen(false)}
        okText="Confirm change"
        okButtonProps={{ disabled: pick === currentPlan }}
        onOk={() => {
          setCurrentPlan(pick);
          setOpen(false);
          message.success(`Switched to ${plans.find((p) => p.id === pick)?.name} (demo, no charge made).`);
        }}
      >
        <Radio.Group value={pick} onChange={(e) => setPick(e.target.value)} className="flex flex-col gap-3 pt-2">
          {plans.map((p) => (
            <Radio key={p.id} value={p.id}>
              <span className="font-semibold">{p.name}</span> <span className="text-muted">· {p.priceMonthly === 0 ? "Free" : `${formatPrice(p.priceMonthly, { cents: true })}/mo`}</span>
              <span className="block text-xs text-muted">{p.tagline}</span>
            </Radio>
          ))}
        </Radio.Group>
      </Modal>
    </div>
  );
}
