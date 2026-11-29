"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, InputNumber, Modal, Select, Switch } from "antd";
import Link from "next/link";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { DataTable, type Option } from "./kit";

export interface StockRow {
  key: string;
  productId: string;
  name: string;
  sku: string;
  branchId: string;
  branchName: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

const avail = (r: StockRow) => r.onHand - r.reserved;

export function StockClient({ rows, branches, products }: { rows: StockRow[]; branches: Option[]; products: Option[] }) {
  const { message } = App.useApp();
  const [data, setData] = useState(rows);
  const [branch, setBranch] = useState<string>();
  const [lowOnly, setLowOnly] = useState(false);
  const [adjust, setAdjust] = useState<StockRow | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [adjustForm] = Form.useForm<{ delta: number; reason: string }>();
  const [transferForm] = Form.useForm<{ productId: string; from: string; to: string; qty: number }>();

  const visible = data.filter((r) => (!branch || r.branchId === branch) && (!lowOnly || avail(r) <= r.reorderPoint));
  const suggestions = data.filter((r) => avail(r) <= r.reorderPoint).sort((a, b) => avail(a) - avail(b)).slice(0, 8);

  const find = (productId: string, branchId: string) => data.find((r) => r.productId === productId && r.branchId === branchId);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Panel className="xl:col-span-2" title="Stock levels" bodyClassName="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select allowClear placeholder="All branches" className="w-full sm:w-52" options={branches} value={branch} onChange={setBranch} />
          <label className="flex items-center gap-2 text-sm"><Switch checked={lowOnly} onChange={setLowOnly} /> Low stock only</label>
          <Button className="sm:ml-auto" onClick={() => setTransferOpen(true)}>Transfer stock</Button>
        </div>
        <DataTable<StockRow>
          rowKey="key"
          dataSource={visible}
          pageSize={10}
          emptyText="No stock rows match."
          rowClassName={(r) => (avail(r) <= r.reorderPoint ? "bg-caution-soft/40" : "")}
          columns={[
            { title: "Product", dataIndex: "name", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.sku}</div></div> },
            { title: "Branch", dataIndex: "branchName" },
            { title: "On hand", dataIndex: "onHand", align: "right", render: (v: number) => <span className="tabular">{v}</span> },
            { title: "Reserved", dataIndex: "reserved", align: "right", render: (v: number) => <span className="tabular">{v}</span> },
            {
              title: "Available",
              align: "right",
              render: (_, r) => (
                <span className="tabular inline-flex items-center gap-2 font-semibold">
                  {avail(r)}
                  {avail(r) <= r.reorderPoint && <StatusTag status={avail(r) <= 0 ? "out_of_stock" : "low_stock"} label={avail(r) <= 0 ? "Out" : "Low"} />}
                </span>
              ),
            },
            { title: "Reorder at", dataIndex: "reorderPoint", align: "right", render: (v: number) => <span className="tabular">{v}</span> },
            { title: "", render: (_, r) => <Button size="small" onClick={() => setAdjust(r)}>Adjust</Button> },
          ]}
        />
      </Panel>

      <Panel title="Reorder suggestions" description="At or below reorder point. Target is 3x the reorder point." bodyClassName="p-0">
        <ul className="divide-y divide-line text-sm">
          {suggestions.length === 0 && <li className="p-5 text-muted">Nothing needs reordering.</li>}
          {suggestions.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="min-w-0"><span className="block truncate font-medium">{r.name}</span><span className="text-xs text-muted">{r.branchName} · {avail(r)} available</span></span>
              <span className="tabular shrink-0 text-xs font-semibold">Order {Math.max(r.reorderPoint * 3 - avail(r), 1)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-line p-4">
          <Link href="/business/suppliers" className="text-sm font-semibold text-brass-strong">Create purchase order</Link>
        </div>
      </Panel>

      <Modal
        title={adjust ? `Adjust stock: ${adjust.name}` : "Adjust stock"}
        open={!!adjust}
        okText="Apply adjustment"
        onCancel={() => setAdjust(null)}
        destroyOnHidden
        afterClose={() => adjustForm.resetFields()}
        onOk={async () => {
          const v = await adjustForm.validateFields();
          if (!adjust) return;
          setData((d) => d.map((r) => (r.key === adjust.key ? { ...r, onHand: r.onHand + v.delta } : r)));
          message.success(`${adjust.name} at ${adjust.branchName} adjusted by ${v.delta > 0 ? "+" : ""}${v.delta}.`);
          setAdjust(null);
        }}
      >
        {adjust && (
          <Form form={adjustForm} layout="vertical" initialValues={{ delta: 0 }}>
            <p className="mb-3 text-sm text-muted">{adjust.branchName} · {adjust.onHand} on hand, {adjust.reserved} reserved.</p>
            <Form.Item
              name="delta"
              label="Change (use a negative number to remove)"
              rules={[
                { required: true, message: "Enter a quantity" },
                { validator: (_, v) => (v === 0 ? Promise.reject(new Error("Change cannot be zero")) : v < -adjust.onHand ? Promise.reject(new Error("Cannot remove more than on hand")) : Promise.resolve()) },
              ]}
            >
              <InputNumber className="w-full" />
            </Form.Item>
            <Form.Item name="reason" label="Reason" rules={[{ required: true, whitespace: true, message: "A reason is required for the audit log" }]}>
              <Input.TextArea rows={2} maxLength={200} placeholder="Cycle count, damaged, received without PO..." />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <ClientModal
        title="Transfer stock between branches"
        open={transferOpen}
        okText="Transfer"
        onCancel={() => setTransferOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await transferForm.validateFields();
          const src = find(v.productId, v.from);
          const dst = find(v.productId, v.to);
          if (!src || !dst) return;
          setData((d) =>
            d.map((r) => (r.key === src.key ? { ...r, onHand: r.onHand - v.qty } : r.key === dst.key ? { ...r, onHand: r.onHand + v.qty } : r)),
          );
          message.success(`Transferred ${v.qty} x ${src.name} from ${src.branchName} to ${dst.branchName}.`);
          transferForm.resetFields();
          setTransferOpen(false);
        }}
      >
        <Form form={transferForm} layout="vertical">
          <Form.Item name="productId" label="Product" rules={[{ required: true, message: "Select a product" }]}><Select showSearch optionFilterProp="label" options={products} /></Form.Item>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item name="from" label="From" rules={[{ required: true, message: "Select source" }]}><Select options={branches} /></Form.Item>
            <Form.Item
              name="to"
              label="To"
              dependencies={["from"]}
              rules={[
                { required: true, message: "Select destination" },
                ({ getFieldValue }) => ({ validator: (_, v) => (v && v === getFieldValue("from") ? Promise.reject(new Error("Must differ from source")) : Promise.resolve()) }),
              ]}
            >
              <Select options={branches} />
            </Form.Item>
          </div>
          <Form.Item
            name="qty"
            label="Quantity"
            dependencies={["productId", "from"]}
            rules={[
              { required: true, message: "Enter a quantity" },
              { type: "number", min: 1, message: "At least 1" },
              ({ getFieldValue }) => ({
                validator: (_, v) => {
                  const src = find(getFieldValue("productId"), getFieldValue("from"));
                  return src && v > avail(src) ? Promise.reject(new Error(`Only ${avail(src)} available at source`)) : Promise.resolve();
                },
              }),
            ]}
          >
            <InputNumber className="w-full" min={1} />
          </Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
