"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { useState } from "react";
import { App, Button, Form, Input, InputNumber, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import type { ActiveSubscription } from "@/lib/mock/admin";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import type { Plan } from "@/types";
import { emptyText, FilterBar, TableCard } from "./shared";

export function SubscriptionsView({ plans, subscriptions }: { plans: Plan[]; subscriptions: ActiveSubscription[] }) {
  const { message } = App.useApp();
  const [rows, setRows] = useState(plans);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [audience, setAudience] = useState<string>();
  const [form] = Form.useForm<Pick<Plan, "priceMonthly" | "priceYearly" | "tagline">>();

  const edit = (p: Plan) => {
    setEditing(p);
    form.setFieldsValue({ priceMonthly: p.priceMonthly, priceYearly: p.priceYearly, tagline: p.tagline });
  };
  const save = async () => {
    const v = await form.validateFields();
    setRows((rs) => rs.map((r) => (r.id === editing?.id ? { ...r, ...v } : r)));
    message.success(`${editing?.name} plan updated. Applies to new subscribers.`);
    setEditing(null);
  };

  const planColumns = (aud: Plan["audience"]): TableColumnsType<Plan> => [
    { title: "Plan", dataIndex: "name", render: (v, p) => <span className="font-semibold">{v}{p.highlighted && <span className="ml-2"><StatusTag status="brass" label="Popular" /></span>}</span> },
    { title: "Monthly", dataIndex: "priceMonthly", align: "right", render: (v: number) => (v ? formatPrice(v) : "Free") },
    { title: "Yearly", dataIndex: "priceYearly", align: "right", render: (v: number) => (v ? formatPrice(v) : "Free") },
    { title: aud === "business" ? "Includes" : "Perks", dataIndex: "features", render: (f: string[]) => <span className="text-xs text-muted">{f.slice(0, 3).join(" · ")}</span> },
    { title: "", key: "a", fixed: "right", width: 80, render: (_, p) => <Button size="small" onClick={() => edit(p)}>Edit</Button> },
  ];

  const subColumns: TableColumnsType<ActiveSubscription> = [
    { title: "Subscriber", dataIndex: "subscriber", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Audience", dataIndex: "audience", render: (v: string) => titleCase(v) },
    { title: "Plan", dataIndex: "plan" },
    { title: "Interval", dataIndex: "interval", render: (v: string) => titleCase(v) },
    { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Renews", dataIndex: "renewsAt", sorter: (a, b) => a.renewsAt.localeCompare(b.renewsAt), render: (v: string) => formatDate(v) },
  ];

  return (
    <div className="space-y-6">
      {(["business", "customer"] as const).map((aud) => (
        <TableCard key={aud}>
          <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">{titleCase(aud)} plans</h2>
          <Table rowKey="id" columns={planColumns(aud)} dataSource={rows.filter((p) => p.audience === aud)} scroll={{ x: 760 }} pagination={false} locale={emptyText("No plans defined.")} />
        </TableCard>
      ))}

      <TableCard>
        <FilterBar>
          <h2 className="mr-auto text-[15px] font-bold">Active subscriptions</h2>
          <Select allowClear placeholder="Audience" value={audience} onChange={setAudience} className="w-40" options={[{ value: "business", label: "Business" }, { value: "customer", label: "Customer" }]} />
        </FilterBar>
        <Table rowKey="id" columns={subColumns} dataSource={subscriptions.filter((s) => !audience || s.audience === audience)} scroll={{ x: 760 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("No subscriptions for this audience.")} />
      </TableCard>

      <ClientModal title={`Edit ${editing?.name ?? ""} plan`} open={editing !== null} onOk={save} onCancel={() => setEditing(null)} okText="Save" destroyOnHidden forceRender>
        <Form form={form} layout="vertical" className="pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="priceMonthly" label="Monthly price (USD)" rules={[{ required: true }]}>
              <InputNumber min={0} step={1} className="w-full" />
            </Form.Item>
            <Form.Item name="priceYearly" label="Yearly price (USD)" rules={[{ required: true }]}>
              <InputNumber min={0} step={1} className="w-full" />
            </Form.Item>
          </div>
          <Form.Item name="tagline" label="Tagline" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
