"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, InputNumber, Select } from "antd";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { formatNumber } from "@/lib/utils";
import { DataTable, type Option } from "./kit";

export interface UnitRow {
  id: string;
  model: string;
  vinLast6: string;
  plate: string;
  branchId: string;
  branchName: string;
  purpose: string;
  status: string;
  mileage: number;
  nextServiceAtMi: number;
}

const PURPOSES = [
  { value: "rental", label: "Rental" },
  { value: "sale", label: "Sale" },
  { value: "both", label: "Rental and sale" },
];

export function FleetClient({ rows, branches, models }: { rows: UnitRow[]; branches: Option[]; models: Option[] }) {
  const { message } = App.useApp();
  const [units, setUnits] = useState(rows);
  const [open, setOpen] = useState(false);
  const [branch, setBranch] = useState<string>();
  const [form] = Form.useForm();

  const visible = units.filter((u) => !branch || u.branchId === branch);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Select allowClear placeholder="All branches" className="w-full sm:w-56" options={branches} value={branch} onChange={setBranch} />
        <Button type="primary" onClick={() => setOpen(true)}>Add unit</Button>
      </div>
      <DataTable<UnitRow>
        rowKey="id"
        dataSource={visible}
        pageSize={10}
        emptyText="No units in this view."
        columns={[
          { title: "Model", dataIndex: "model", render: (v: string, r) => <Link href={`/business/fleet/${r.id}`} className="font-semibold hover:text-brass-strong">{v}</Link> },
          { title: "VIN", dataIndex: "vinLast6", render: (v: string) => <span className="tabular">…{v}</span> },
          { title: "Plate", dataIndex: "plate" },
          { title: "Branch", dataIndex: "branchName" },
          { title: "Purpose", dataIndex: "purpose", render: (v: string) => PURPOSES.find((p) => p.value === v)?.label ?? v },
          { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          { title: "Mileage", dataIndex: "mileage", align: "right", render: (v: number) => <span className="tabular">{formatNumber(v)} mi</span> },
          {
            title: "Next service",
            render: (_, r) => {
              const left = r.nextServiceAtMi - r.mileage;
              const soon = left <= 500;
              return (
                <span className={soon ? "inline-flex items-center gap-1 font-semibold text-[#8a520f]" : ""}>
                  {soon && <AlertTriangle className="h-3.5 w-3.5" aria-label="Service due soon" />}
                  {formatNumber(r.nextServiceAtMi)} mi <span className="font-normal text-muted">({formatNumber(left)} mi left)</span>
                </span>
              );
            },
          },
        ]}
      />
      <ClientModal
        title="Add unit"
        open={open}
        okText="Add unit"
        onCancel={() => setOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          setUnits((u) => [
            {
              id: `un_new_${u.length + 1}`,
              model: models.find((m) => m.value === v.model)?.label ?? v.model,
              vinLast6: String(v.vin).slice(-6).toUpperCase(),
              plate: v.plate,
              branchId: v.branch,
              branchName: branches.find((b) => b.value === v.branch)?.label ?? v.branch,
              purpose: v.purpose,
              status: "available",
              mileage: v.mileage,
              nextServiceAtMi: Math.ceil((v.mileage + 1) / 6000) * 6000,
            },
            ...u,
          ]);
          form.resetFields();
          setOpen(false);
          message.success("Unit added to your fleet.");
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ purpose: "rental", mileage: 0 }}>
          <Form.Item name="model" label="Model" rules={[{ required: true, message: "Select a model" }]}><Select showSearch optionFilterProp="label" options={models} /></Form.Item>
          <Form.Item name="vin" label="VIN" rules={[{ required: true, message: "Enter the VIN" }, { len: 17, message: "A VIN has 17 characters" }]}><Input maxLength={17} /></Form.Item>
          <Form.Item name="plate" label="Plate" rules={[{ required: true, message: "Enter the plate" }]}><Input /></Form.Item>
          <Form.Item name="branch" label="Branch" rules={[{ required: true, message: "Select a branch" }]}><Select options={branches} /></Form.Item>
          <Form.Item name="purpose" label="Purpose"><Select options={PURPOSES} /></Form.Item>
          <Form.Item name="mileage" label="Current mileage" rules={[{ required: true, message: "Enter mileage" }]}><InputNumber min={0} className="w-full" suffix="mi" /></Form.Item>
        </Form>
      </ClientModal>
    </>
  );
}
