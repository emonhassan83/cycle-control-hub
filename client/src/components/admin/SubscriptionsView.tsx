"use client";

import { useState } from "react";
import { App, Button, Form, Input, InputNumber, Select, Table, type TableColumnsType } from "antd";
import { ClientModal } from "@/components/portal/ClientModal";
import { StatusTag } from "@/components/portal/ui";
import { syncPlanStripe, updatePlan } from "@/lib/actions/admin";
import type { AdminPlan, AdminSubscription } from "@/lib/data/admin-types";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { emptyText, FilterBar, TableCard } from "./shared";

interface PlanForm {
  priceMonthly: number;
  priceYearly: number;
  tagline: string;
  commissionPct?: number;
}

export function SubscriptionsView({ plans, subscriptions }: { plans: AdminPlan[]; subscriptions: AdminSubscription[] }) {
  const { message } = App.useApp();
  const [editing, setEditing] = useState<AdminPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState<string>();
  const [audience, setAudience] = useState<string>();
  const [form] = Form.useForm<PlanForm>();

  const edit = (p: AdminPlan) => {
    setEditing(p);
    form.setFieldsValue({ priceMonthly: p.priceMonthly, priceYearly: p.priceYearly, tagline: p.tagline, commissionPct: p.commissionBps === null ? undefined : p.commissionBps / 100 });
  };
  const save = async () => {
    if (!editing) return;
    const v = await form.validateFields();
    setSaving(true);
    const r = await updatePlan(editing.code, {
      priceMonthly: v.priceMonthly,
      priceYearly: v.priceYearly,
      tagline: v.tagline,
      commissionBps: editing.audience === "business" && v.commissionPct !== undefined && v.commissionPct !== null ? Math.round(v.commissionPct * 100) : null,
    });
    setSaving(false);
    if (!r.ok) return message.error(r.error);
    message.success(`${editing.name} plan updated. Applies to new subscribers.`);
    setEditing(null);
  };
  const sync = async (p: AdminPlan) => {
    setSyncing(p.code);
    const r = await syncPlanStripe(p.code);
    setSyncing(undefined);
    if (r.ok) message.success(`${p.name} synced with Stripe`);
    else if (r.status === 503) message.info("Stripe is not configured (simulation mode), so plans cannot be synced yet.");
    else message.error(r.error);
  };

  const planColumns = (aud: AdminPlan["audience"]): TableColumnsType<AdminPlan> => [
    { title: "Plan", dataIndex: "name", render: (v, p) => <span className="font-semibold">{v}{p.highlighted && <span className="ml-2"><StatusTag status="brass" label="Popular" /></span>}{!p.active && <span className="ml-2"><StatusTag status="retired" label="Inactive" /></span>}</span> },
    { title: "Monthly", dataIndex: "priceMonthly", align: "right", render: (v: number) => (v ? formatPrice(v) : "Free") },
    { title: "Yearly", dataIndex: "priceYearly", align: "right", render: (v: number) => (v ? formatPrice(v) : "Free") },
    ...(aud === "business" ? [{ title: "Commission", dataIndex: "commissionBps", align: "right" as const, render: (v: number | null) => (v === null ? "-" : `${(v / 100).toFixed(1)}%`) }] : []),
    { title: aud === "business" ? "Includes" : "Perks", dataIndex: "features", render: (f: string[]) => <span className="text-xs text-muted">{f.slice(0, 3).join(" · ")}</span> },
    { title: "Stripe", dataIndex: "stripeSynced", render: (v: boolean) => <StatusTag status={v ? "succeeded" : "not_started"} label={v ? "Synced" : "Not synced"} /> },
    {
      title: "",
      key: "a",
      fixed: "right",
      width: 170,
      render: (_, p) => (
        <div className="flex gap-1">
          <Button size="small" onClick={() => edit(p)}>Edit</Button>
          <Button size="small" loading={syncing === p.code} disabled={p.priceMonthly === 0 && p.priceYearly === 0} onClick={() => sync(p)}>Sync Stripe</Button>
        </div>
      ),
    },
  ];

  const subColumns: TableColumnsType<AdminSubscription> = [
    { title: "Subscriber", dataIndex: "subscriber", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Audience", dataIndex: "audience", render: (v: string) => titleCase(v) },
    { title: "Plan", dataIndex: "planCode", render: (v: string) => titleCase(v) },
    { title: "Interval", dataIndex: "interval", render: (v: string) => titleCase(v) },
    { title: "Status", dataIndex: "status", render: (v: string, s) => <StatusTag status={v} label={s.cancelAtPeriodEnd ? `${titleCase(v)} (cancels)` : undefined} /> },
    { title: "Renews", dataIndex: "renewsAt", sorter: (a, b) => a.renewsAt.localeCompare(b.renewsAt), render: (v: string) => (v ? formatDate(v) : "-") },
  ];

  return (
    <div className="space-y-6">
      {(["business", "customer"] as const).map((aud) => (
        <TableCard key={aud}>
          <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">{titleCase(aud)} plans</h2>
          <Table rowKey="code" columns={planColumns(aud)} dataSource={plans.filter((p) => p.audience === aud)} scroll={{ x: 900 }} pagination={false} locale={emptyText("No plans defined.")} />
        </TableCard>
      ))}

      <TableCard>
        <FilterBar>
          <h2 className="mr-auto text-[15px] font-bold">Subscriptions</h2>
          <Select allowClear placeholder="Audience" value={audience} onChange={setAudience} className="w-40" options={[{ value: "business", label: "Business" }, { value: "customer", label: "Customer" }]} />
        </FilterBar>
        <Table rowKey="id" columns={subColumns} dataSource={subscriptions.filter((s) => !audience || s.audience === audience)} scroll={{ x: 760 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("No subscriptions yet.")} />
      </TableCard>

      <ClientModal title={`Edit ${editing?.name ?? ""} plan`} open={editing !== null} onOk={save} okButtonProps={{ loading: saving }} onCancel={() => setEditing(null)} okText="Save" destroyOnHidden forceRender>
        <Form form={form} layout="vertical" className="pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="priceMonthly" label="Monthly price (USD)" rules={[{ required: true }]}>
              <InputNumber min={0} step={1} className="w-full" />
            </Form.Item>
            <Form.Item name="priceYearly" label="Yearly price (USD)" rules={[{ required: true }]}>
              <InputNumber min={0} step={1} className="w-full" />
            </Form.Item>
          </div>
          {editing?.audience === "business" && (
            <Form.Item name="commissionPct" label="Platform commission (%)" extra="Applied to businesses on this plan unless they have their own rate.">
              <InputNumber min={0} max={30} step={0.5} className="w-full" />
            </Form.Item>
          )}
          <Form.Item name="tagline" label="Tagline" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
