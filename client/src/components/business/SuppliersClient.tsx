"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, InputNumber, Select } from "antd";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";
import { DataTable, type Option } from "./kit";

export interface SupplierRow {
  id: string;
  name: string;
  contact: string;
  email: string;
  leadTimeDays: number;
  openPOs: number;
}
export interface PoRow {
  id: string;
  number: string;
  supplierName: string;
  itemsSummary: string;
  total: number;
  status: string;
  eta: string;
}

const TODAY = "2026-11-28";
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

interface FormValues {
  supplierId: string;
  lines: { productId: string; quantity: number; unitCost: number }[];
}

export function SuppliersClient({
  suppliers,
  pos,
  products,
}: {
  suppliers: SupplierRow[];
  pos: PoRow[];
  products: (Option & { cost: number })[];
}) {
  const { message } = App.useApp();
  const [orders, setOrders] = useState(pos);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const lines = Form.useWatch("lines", form);
  const total = (lines ?? []).reduce((s, l) => s + (l?.quantity ?? 0) * (l?.unitCost ?? 0), 0);

  return (
    <div className="space-y-6">
      <Panel title="Suppliers" bodyClassName="p-0">
        <DataTable<SupplierRow>
          rowKey="id"
          dataSource={suppliers}
          pagination={false}
          emptyText="No suppliers yet."
          columns={[
            { title: "Supplier", dataIndex: "name", render: (v: string) => <b>{v}</b> },
            { title: "Contact", dataIndex: "contact" },
            { title: "Email", dataIndex: "email" },
            { title: "Lead time", dataIndex: "leadTimeDays", render: (v: number) => `${v} days` },
            { title: "Open POs", dataIndex: "openPOs", align: "right" },
          ]}
        />
      </Panel>
      <Panel title="Purchase orders" action={<Button type="primary" size="small" onClick={() => setOpen(true)}>Create PO</Button>} bodyClassName="p-0">
        <DataTable<PoRow>
          rowKey="id"
          dataSource={orders}
          emptyText="No purchase orders yet."
          columns={[
            { title: "PO", dataIndex: "number", render: (v: string) => <b>{v}</b> },
            { title: "Supplier", dataIndex: "supplierName" },
            { title: "Items", dataIndex: "itemsSummary" },
            { title: "Total", dataIndex: "total", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v)}</span> },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v === "ordered" ? "confirmed" : v === "received" ? "completed" : v} label={v.charAt(0).toUpperCase() + v.slice(1)} /> },
            { title: "ETA", dataIndex: "eta", render: (v: string) => formatDate(v) },
          ]}
        />
      </Panel>

      <ClientModal
        title="Create purchase order"
        open={open}
        okText="Create PO"
        width={640}
        onCancel={() => setOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          const sup = suppliers.find((s) => s.id === v.supplierId);
          if (!sup) return;
          setOrders((o) => [
            {
              id: `po_new_${o.length}`,
              number: `PO-${2050 + o.length}`,
              supplierName: sup.name,
              itemsSummary: v.lines.map((l) => `${l.quantity} x ${products.find((p) => p.value === l.productId)?.label}`).join(", "),
              total: v.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0),
              status: "draft",
              eta: addDays(TODAY, sup.leadTimeDays),
            },
            ...o,
          ]);
          form.resetFields();
          setOpen(false);
          message.success("Purchase order created as a draft.");
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ lines: [{ quantity: 1 }] }}>
          <Form.Item name="supplierId" label="Supplier" rules={[{ required: true, message: "Select a supplier" }]}>
            <Select options={suppliers.map((s) => ({ value: s.id, label: `${s.name} (${s.leadTimeDays}d lead time)` }))} />
          </Form.Item>
          <Form.List name="lines" rules={[{ validator: async (_, v) => { if (!v || v.length < 1) throw new Error("Add at least one line"); } }]}>
            {(fields, { add, remove }, { errors }) => (
              <div className="space-y-2">
                {fields.map((f) => (
                  <div key={f.key} className="grid grid-cols-[1fr_80px_100px_auto] items-start gap-2">
                    <Form.Item name={[f.name, "productId"]} rules={[{ required: true, message: "Select product" }]} className="!mb-0">
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder="Product"
                        options={products}
                        onChange={(id) => {
                          const cost = products.find((p) => p.value === id)?.cost ?? 0;
                          form.setFieldValue(["lines", f.name, "unitCost"], cost);
                        }}
                      />
                    </Form.Item>
                    <Form.Item name={[f.name, "quantity"]} rules={[{ required: true, message: "Qty" }]} className="!mb-0"><InputNumber min={1} placeholder="Qty" aria-label="Quantity" className="w-full" /></Form.Item>
                    <Form.Item name={[f.name, "unitCost"]} rules={[{ required: true, message: "Cost" }]} className="!mb-0"><InputNumber min={0} prefix="$" placeholder="Unit" aria-label="Unit cost" className="w-full" /></Form.Item>
                    <Button type="text" aria-label="Remove line" icon={<Trash2 className="h-4 w-4" />} disabled={fields.length === 1} onClick={() => remove(f.name)} />
                  </div>
                ))}
                <Form.ErrorList errors={errors} />
                <Button type="dashed" icon={<Plus className="h-4 w-4" />} onClick={() => add({ quantity: 1 })}>Add line</Button>
              </div>
            )}
          </Form.List>
          <p className="mt-4 text-right text-sm font-bold">Total: <span className="tabular">{formatPrice(total, { cents: true })}</span></p>
        </Form>
      </ClientModal>
    </div>
  );
}
