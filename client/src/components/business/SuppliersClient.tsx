"use client";

import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, InputNumber, Select } from "antd";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { createPoAction, createSupplierAction, deleteSupplierAction, poTransitionAction, receivePoAction } from "@/lib/actions/business";
import type { PoRow, SupplierRow } from "@/lib/data/business";
import { formatDate, formatPrice } from "@/lib/utils";
import { DataTable, useExec, type Option } from "./kit";

interface FormValues {
  supplierId: string;
  branchId: string;
  lines: { productId: string; quantity: number; unitCost: number }[];
}

export function SuppliersClient({ suppliers, pos, products, branches }: { suppliers: SupplierRow[]; pos: PoRow[]; products: (Option & { cost: number })[]; branches: Option[] }) {
  const { modal } = App.useApp();
  const { busy, exec } = useExec();
  const [open, setOpen] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [form] = Form.useForm<FormValues>();
  const [supplierForm] = Form.useForm();

  const lines = Form.useWatch("lines", form);
  const total = (lines ?? []).reduce((s, l) => s + (l?.quantity ?? 0) * (l?.unitCost ?? 0), 0);

  const removeSupplier = (s: SupplierRow) =>
    modal.confirm({
      title: `Remove ${s.name}?`,
      content: "Suppliers with open purchase orders cannot be removed.",
      okText: "Remove",
      okButtonProps: { danger: true },
      onOk: async () => {
        const r = await exec(() => deleteSupplierAction(s.id), `${s.name} removed.`);
        if (!r.ok) throw new Error("remove failed");
      },
    });

  return (
    <div className="space-y-6">
      <Panel title="Suppliers" action={<Button size="small" onClick={() => setSupplierOpen(true)}>Add supplier</Button>} bodyClassName="p-0">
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
            { title: "", render: (_, s) => <Button size="small" danger disabled={busy} onClick={() => removeSupplier(s)}>Remove</Button> },
          ]}
        />
      </Panel>
      <Panel title="Purchase orders" action={<Button type="primary" size="small" disabled={suppliers.length === 0} onClick={() => setOpen(true)}>Create PO</Button>} bodyClassName="p-0">
        <DataTable<PoRow>
          rowKey="id"
          dataSource={pos}
          emptyText="No purchase orders yet."
          columns={[
            { title: "PO", dataIndex: "number", render: (v: string) => <b>{v}</b> },
            { title: "Supplier", dataIndex: "supplierName" },
            { title: "Items", dataIndex: "itemsSummary" },
            { title: "Total", dataIndex: "total", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v, { cents: true })}</span> },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
            { title: "ETA", dataIndex: "eta", render: (v: string) => (v ? formatDate(v) : "n/a") },
            {
              title: "",
              render: (_, p) => (
                <div className="flex gap-1">
                  {p.status === "draft" && <Button size="small" disabled={busy} onClick={() => exec(() => poTransitionAction(p.id, "order"), `${p.number} sent to the supplier.`)}>Place order</Button>}
                  {p.status === "ordered" && <Button size="small" type="primary" disabled={busy} onClick={() => exec(() => receivePoAction(p.id, p.lines.map((l) => ({ productId: l.productId, quantity: l.quantity }))), `${p.number} received into stock.`)}>Receive all</Button>}
                  {["draft", "ordered"].includes(p.status) && <Button size="small" danger disabled={busy} onClick={() => exec(() => poTransitionAction(p.id, "cancel"), `${p.number} cancelled.`)}>Cancel</Button>}
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <ClientModal
        title="Add supplier"
        open={supplierOpen}
        okText="Add supplier"
        confirmLoading={busy}
        onCancel={() => setSupplierOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await supplierForm.validateFields();
          const r = await exec(() => createSupplierAction(v), "Supplier added.");
          if (r.ok) {
            supplierForm.resetFields();
            setSupplierOpen(false);
          }
        }}
      >
        <Form form={supplierForm} layout="vertical" initialValues={{ leadTimeDays: 7 }}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="contact" label="Contact person"><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
          <Form.Item name="phone" label="Phone"><Input /></Form.Item>
          <Form.Item name="leadTimeDays" label="Lead time (days)"><InputNumber min={0} className="w-full" /></Form.Item>
        </Form>
      </ClientModal>

      <ClientModal
        title="Create purchase order"
        open={open}
        okText="Create PO"
        width={640}
        confirmLoading={busy}
        onCancel={() => setOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          const r = await exec(() => createPoAction({ supplierId: v.supplierId, branchId: v.branchId, lines: v.lines }), "Purchase order created as a draft.");
          if (r.ok) {
            form.resetFields();
            setOpen(false);
          }
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ lines: [{ quantity: 1 }] }}>
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <Form.Item name="supplierId" label="Supplier" rules={[{ required: true, message: "Select a supplier" }]}>
              <Select options={suppliers.map((s) => ({ value: s.id, label: `${s.name} (${s.leadTimeDays}d lead time)` }))} />
            </Form.Item>
            <Form.Item name="branchId" label="Deliver to branch" rules={[{ required: true, message: "Select a branch" }]}><Select options={branches} /></Form.Item>
          </div>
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
                        onChange={(id) => form.setFieldValue(["lines", f.name, "unitCost"], products.find((p) => p.value === id)?.cost ?? 0)}
                      />
                    </Form.Item>
                    <Form.Item name={[f.name, "quantity"]} rules={[{ required: true, message: "Qty" }]} className="!mb-0"><InputNumber min={1} precision={0} placeholder="Qty" aria-label="Quantity" className="w-full" /></Form.Item>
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
