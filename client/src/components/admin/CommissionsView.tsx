"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { useState } from "react";
import { App, Button, Form, Input, InputNumber, Select, Table, type TableColumnsType } from "antd";
import { Plus } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { formatPrice } from "@/lib/utils";
import type { Organization } from "@/types";
import { emptyText, TableCard } from "./shared";

interface Rule { planId: string; plan: string; rate: number }
interface Override { organizationId: string; rate: number; reason: string }

export function CommissionsView({
  orgs,
  rules: initialRules,
  overrides: initialOverrides,
}: {
  orgs: Organization[];
  rules: Rule[];
  overrides: Override[];
}) {
  const { message } = App.useApp();
  const [rules, setRules] = useState(initialRules);
  const [overrides, setOverrides] = useState(initialOverrides);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<number>(1000);
  const [calcOrg, setCalcOrg] = useState(orgs.find((o) => o.status === "approved")?.id ?? orgs[0]?.id);
  const [form] = Form.useForm<Override>();

  const planRate = (plan: string) => rules.find((r) => r.plan.toLowerCase() === plan)?.rate ?? 10;
  const effectiveRate = (o: Organization) => overrides.find((x) => x.organizationId === o.id)?.rate ?? planRate(o.plan);
  const orgName = (id: string) => orgs.find((o) => o.id === id)?.name ?? id;

  const addOverride = async () => {
    const v = await form.validateFields();
    setOverrides((os) => [...os.filter((o) => o.organizationId !== v.organizationId), v]);
    message.success(`Override saved for ${orgName(v.organizationId)}`);
    setOpen(false);
    form.resetFields();
  };

  const earned: TableColumnsType<Organization> = [
    { title: "Business", dataIndex: "name", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Plan", dataIndex: "plan", render: (v: string) => <StatusTag status={v} /> },
    { title: "Monthly GMV", dataIndex: "monthlyGmv", align: "right", sorter: (a, b) => a.monthlyGmv - b.monthlyGmv, render: (v: number) => formatPrice(v) },
    { title: "Effective rate", align: "right", render: (_, o) => `${effectiveRate(o)}%` },
    {
      title: "Commission earned",
      align: "right",
      sorter: (a, b) => a.monthlyGmv * effectiveRate(a) - b.monthlyGmv * effectiveRate(b),
      render: (_, o) => formatPrice((o.monthlyGmv * effectiveRate(o)) / 100, { cents: true }),
    },
  ];

  const calcOrgRow = orgs.find((o) => o.id === calcOrg);
  const rate = calcOrgRow ? effectiveRate(calcOrgRow) : 10;
  const fee = ((amount || 0) * rate) / 100;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Commission by plan" description="Default platform fee applied to each marketplace transaction.">
          <ul className="space-y-3">
            {rules.map((r) => (
              <li key={r.planId} className="flex items-center justify-between gap-3">
                <span className="font-semibold">{r.plan}</span>
                <span className="flex items-center gap-2">
                  <InputNumber
                    min={0}
                    max={30}
                    step={0.5}
                    value={r.rate}
                    suffix="%"
                    aria-label={`${r.plan} commission`}
                    onChange={(v) => setRules((rs) => rs.map((x) => (x.planId === r.planId ? { ...x, rate: v ?? 0 } : x)))}
                    className="w-28"
                  />
                </span>
              </li>
            ))}
          </ul>
          <Button className="mt-4" onClick={() => message.success("Commission rules saved. Applies to new transactions.")}>Save rules</Button>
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
            <div className="flex justify-between"><dt className="text-muted">Platform fee ({rate}%)</dt><dd className="tabular text-trail">{formatPrice(fee, { cents: true })}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Business payout</dt><dd className="tabular">{formatPrice((amount || 0) - fee, { cents: true })}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-muted">Stripe processing fees are billed separately by Stripe and are not included.</p>
        </Panel>
      </div>

      <TableCard>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-bold">Per-business overrides</h2>
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>Add override</Button>
        </div>
        <Table
          rowKey="organizationId"
          size="small"
          pagination={false}
          dataSource={overrides}
          scroll={{ x: 560 }}
          locale={emptyText("No overrides. Every business uses its plan default.")}
          columns={[
            { title: "Business", render: (_, o: Override) => orgName(o.organizationId) },
            { title: "Rate", dataIndex: "rate", align: "right", render: (v: number) => `${v}%` },
            { title: "Reason", dataIndex: "reason" },
            { title: "", key: "a", width: 90, render: (_, o: Override) => <Button size="small" danger onClick={() => { setOverrides((os) => os.filter((x) => x.organizationId !== o.organizationId)); message.info("Override removed"); }}>Remove</Button> },
          ]}
        />
      </TableCard>

      <TableCard>
        <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">Commission earned per business (monthly)</h2>
        <Table rowKey="id" columns={earned} dataSource={orgs} scroll={{ x: 640 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("No businesses yet.")} />
      </TableCard>

      <ClientModal title="Add commission override" open={open} onOk={addOverride} onCancel={() => setOpen(false)} okText="Save" destroyOnHidden forceRender>
        <Form form={form} layout="vertical" className="pt-2">
          <Form.Item name="organizationId" label="Business" rules={[{ required: true, message: "Select a business" }]}>
            <Select options={orgs.map((o) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
          <Form.Item name="rate" label="Commission rate (%)" rules={[{ required: true }]}>
            <InputNumber min={0} max={30} step={0.5} className="w-full" />
          </Form.Item>
          <Form.Item name="reason" label="Reason" rules={[{ required: true, message: "Record why for the audit log" }]}>
            <Input />
          </Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
