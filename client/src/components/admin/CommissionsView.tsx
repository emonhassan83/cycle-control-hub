"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, InputNumber, Select, Table, type TableColumnsType } from "antd";
import { Panel, StatusTag } from "@/components/portal/ui";
import type { AdminOrg, AdminPlan } from "@/lib/data/admin-types";
import { formatPrice } from "@/lib/utils";
import { emptyText, TableCard } from "./shared";

const pct = (bps: number) => `${(bps / 100).toFixed(1)}%`;

export function CommissionsView({ orgs, plans, gross }: { orgs: AdminOrg[]; plans: AdminPlan[]; gross: Record<string, number> }) {
  const businessPlans = plans.filter((p) => p.audience === "business");
  const planBps = (code: string) => businessPlans.find((p) => p.code === code)?.commissionBps ?? 0;
  const effective = (o: AdminOrg) => o.commissionBps ?? planBps(o.planCode);

  const [amount, setAmount] = useState<number>(1000);
  const [calcOrg, setCalcOrg] = useState(orgs.find((o) => o.status === "approved")?.id ?? orgs[0]?.id);
  const calcRow = orgs.find((o) => o.id === calcOrg);
  const bps = calcRow ? effective(calcRow) : 0;
  const fee = ((amount || 0) * bps) / 10000;

  const columns: TableColumnsType<AdminOrg> = [
    { title: "Business", dataIndex: "name", render: (v: string, o) => <Link href={`/admin/businesses/${o.id}`} className="font-semibold hover:text-brass-strong">{v}</Link> },
    { title: "Plan", dataIndex: "planCode", render: (v: string) => <StatusTag status={v} /> },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Plan rate", align: "right", render: (_, o) => pct(planBps(o.planCode)) },
    { title: "Business override", dataIndex: "commissionBps", align: "right", render: (v: number | null) => (v === null ? "-" : pct(v)) },
    { title: "Effective rate", align: "right", render: (_, o) => <span className="font-semibold">{pct(effective(o))}</span> },
    { title: "Gross volume (top 5)", align: "right", sorter: (a, b) => (gross[a.id] ?? 0) - (gross[b.id] ?? 0), render: (_, o) => (gross[o.id] ? formatPrice(gross[o.id], { cents: true }) : "-") },
  ];

  return (
    <div className="space-y-6">
      <Alert
        type="info"
        showIcon
        title="How commission is set"
        description="Each plan carries a platform commission (edit it under Subscriptions). A business-specific rate overrides its plan; set it on the business's page. There is no standalone platform-wide setting yet."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Commission by plan" description="Platform fee applied to each marketplace transaction.">
          {businessPlans.length === 0 ? (
            <p className="text-sm text-muted">No business plans defined.</p>
          ) : (
            <ul className="space-y-3">
              {businessPlans.map((p) => (
                <li key={p.code} className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="tabular">{p.commissionBps === null ? "-" : pct(p.commissionBps)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Example calculation" description="How a transaction splits between the platform and the business.">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-muted">
              Business
              <Select className="mt-1 w-full" value={calcOrg} onChange={setCalcOrg} options={orgs.map((o) => ({ value: o.id, label: o.name }))} />
            </label>
            <label className="text-xs font-semibold text-muted">
              Sale amount
              <InputNumber className="mt-1 w-full" min={0} prefix="$" value={amount} onChange={(v) => setAmount(v ?? 0)} />
            </label>
          </div>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Customer pays</dt><dd className="tabular">{formatPrice(amount || 0, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Platform fee ({pct(bps)})</dt><dd className="tabular text-trail">{formatPrice(fee, { cents: true })}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Business payout</dt><dd className="tabular">{formatPrice((amount || 0) - fee, { cents: true })}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-muted">Stripe processing fees are billed separately by Stripe and are not included.</p>
        </Panel>
      </div>

      <TableCard>
        <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">Rates per business</h2>
        <Table rowKey="id" columns={columns} dataSource={orgs} scroll={{ x: 860 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No businesses yet.")} />
      </TableCard>
    </div>
  );
}
