"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, App, Radio } from "antd";
import { Check } from "lucide-react";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { openBillingPortal, subscribe } from "@/lib/actions/account";
import { formatDate, formatPrice } from "@/lib/utils";
import type { Plan } from "@/types";

export function MembershipView({
  plans,
  current,
  renewsAt,
  status,
}: {
  plans: Plan[];
  current: Plan | null;
  renewsAt: string | null;
  status: string | null;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [portalNote, setPortalNote] = useState("");
  const free = plans.find((p) => p.priceMonthly === 0);
  const plan = current ?? free ?? null;

  const choose = (code: string) =>
    start(async () => {
      const r = await subscribe(code, interval);
      if (!r.ok) {
        message.error(r.error);
        return;
      }
      message.success("Membership activated.");
      router.refresh();
    });

  const manage = () =>
    start(async () => {
      const r = await openBillingPortal();
      if (r && !r.ok) setPortalNote(r.status === 503 || r.status === 400 ? "The billing portal is not available in test mode. Plan changes will be handled once live billing is on." : r.error);
    });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Panel title="Current plan" action={current ? <Button variant="outline" size="sm" disabled={pending} onClick={manage}>Manage billing</Button> : undefined}>
          {plan ? (
            <>
              <p className="display text-3xl">{plan.name}</p>
              <p className="text-sm text-muted">
                {plan.priceMonthly === 0 ? "Free" : `${formatPrice(plan.priceMonthly, { cents: true })}/month`} · {plan.tagline}
                {current && renewsAt ? ` · ${status ?? "active"}, renews ${formatDate(renewsAt)}` : ""}
              </p>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" /> {f}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">No plan information available.</p>
          )}
          {portalNote && <Alert className="mt-4" type="info" showIcon title={portalNote} />}
        </Panel>

        {!current && (
          <Panel title="Upgrade" description="Pick a plan. In test mode it activates immediately and no card is charged.">
            <Radio.Group value={interval} onChange={(e) => setInterval(e.target.value)} className="mb-4">
              <Radio.Button value="month">Monthly</Radio.Button>
              <Radio.Button value="year">Yearly</Radio.Button>
            </Radio.Group>
            <ul className="space-y-3">
              {plans.filter((p) => p.priceMonthly > 0).map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line p-4">
                  <span>
                    <span className="font-semibold">{p.name}</span> <span className="text-muted">· {formatPrice(interval === "month" ? p.priceMonthly : p.priceYearly, { cents: true })}/{interval === "month" ? "mo" : "yr"}</span>
                    <span className="block text-xs text-muted">{p.tagline}</span>
                  </span>
                  <Button variant={p.highlighted ? "brass" : "outline"} size="sm" disabled={pending} onClick={() => choose(p.id)}>Choose</Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
      <Panel title="Loyalty points" className="h-fit">
        <p className="text-sm text-muted">Loyalty points are not available yet. Rider+ and Road Club perks apply to rentals, shipping and service from your plan.</p>
      </Panel>
    </div>
  );
}
