"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { useState } from "react";
import { App, Form, InputNumber, Radio, Select, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { formatDate, titleCase } from "@/lib/utils";

export interface RequestRow {
  id: string;
  name: string;
  quantity: number;
  workOrderNumber: string;
  urgency: string;
  status: string;
  createdAt: string;
}

interface FormValues {
  productId: string;
  quantity: number;
  jobId: string;
  urgency: "low" | "normal" | "urgent";
}

const tagStatus: Record<string, string> = { ordered: "shipped", received: "delivered", rejected: "failed" };

export function PartsRequests({
  initial,
  products,
  jobs,
  today,
}: {
  initial: RequestRow[];
  products: { id: string; name: string; sku: string }[];
  jobs: { id: string; number: string; vehicle: string }[];
  today: string;
}) {
  const { message } = App.useApp();
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const columns: ColumnsType<RequestRow> = [
    { title: "Part", dataIndex: "name", render: (v: string) => <span className="font-semibold">{v}</span> },
    { title: "Qty", dataIndex: "quantity", align: "right" },
    { title: "Job", dataIndex: "workOrderNumber" },
    { title: "Urgency", dataIndex: "urgency", render: (v: string) => <StatusTag status={v === "urgent" ? "failed" : v === "normal" ? "info" : "neutral"} label={titleCase(v)} /> },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={tagStatus[v] ?? v} label={titleCase(v)} /> },
    { title: "Requested", dataIndex: "createdAt", render: (v: string) => formatDate(v) },
  ];

  const submit = async () => {
    const v = await form.validateFields();
    const prod = products.find((p) => p.id === v.productId)!;
    const job = jobs.find((j) => j.id === v.jobId)!;
    setRows((r) => [{ id: `pr_new_${r.length}`, name: prod.name, quantity: v.quantity, workOrderNumber: job.number, urgency: v.urgency, status: "requested", createdAt: today }, ...r]);
    message.success("Parts request sent to the parts desk.");
    setOpen(false);
    form.resetFields();
  };

  return (
    <Panel
      title="Requests"
      action={<Button variant="brass" size="md" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New request</Button>}
      bodyClassName="p-2 sm:p-4"
    >
      <Table<RequestRow> rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 640 }} locale={{ emptyText: "No requests yet." }} />
      <ClientModal title="New parts request" open={open} onCancel={() => setOpen(false)} onOk={submit} okText="Send request" destroyOnHidden forceRender>
        <Form form={form} layout="vertical" initialValues={{ quantity: 1, urgency: "normal" }} className="pt-2">
          <Form.Item name="productId" label="Part" rules={[{ required: true, message: "Choose a part" }]}>
            <Select size="large" showSearch optionFilterProp="label" placeholder="Search parts" options={products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))} />
          </Form.Item>
          <Form.Item name="quantity" label="Quantity" rules={[{ required: true, message: "Enter a quantity" }]}>
            <InputNumber size="large" min={1} precision={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="jobId" label="For job" rules={[{ required: true, message: "Choose a job" }]}>
            <Select size="large" placeholder="Select job" options={jobs.map((j) => ({ value: j.id, label: `${j.number} · ${j.vehicle}` }))} />
          </Form.Item>
          <Form.Item name="urgency" label="Urgency">
            <Radio.Group optionType="button" buttonStyle="solid" options={[{ value: "low", label: "Low" }, { value: "normal", label: "Normal" }, { value: "urgent", label: "Urgent" }]} />
          </Form.Item>
        </Form>
      </ClientModal>
    </Panel>
  );
}
