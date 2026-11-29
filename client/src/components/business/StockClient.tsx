"use client";

import { Button, Form, Input, InputNumber, Modal, Select, Switch } from "antd";
import Link from "next/link";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { adjustStockAction, setReorderPointAction } from "@/lib/actions/business";
import type { StockRow } from "@/lib/data/business";
import { DataTable, useExec, type Option } from "./kit";

const avail = (r: StockRow) => r.onHand - r.reserved;

export function StockClient({ rows, branches }: { rows: StockRow[]; branches: Option[]; products: (Option & { cost: number })[] }) {
  const { busy, exec } = useExec();
  const [branch, setBranch] = useState<string>();
  const [lowOnly, setLowOnly] = useState(false);
  const [adjust, setAdjust] = useState<StockRow | null>(null);
  const [reorder, setReorder] = useState<StockRow | null>(null);
  const [adjustForm] = Form.useForm<{ delta: number; reason: string }>();
  const [reorderForm] = Form.useForm<{ reorderPoint: number }>();

  const visible = rows.filter((r) => (!branch || r.branchId === branch) && (!lowOnly || avail(r) <= r.reorderPoint));
  const suggestions = rows.filter((r) => avail(r) <= r.reorderPoint).sort((a, b) => avail(a) - avail(b)).slice(0, 8);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Panel className="xl:col-span-2" title="Stock levels" bodyClassName="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select allowClear placeholder="All branches" className="w-full sm:w-52" options={branches} value={branch} onChange={setBranch} />
          <label className="flex items-center gap-2 text-sm"><Switch checked={lowOnly} onChange={setLowOnly} /> Low stock only</label>
        </div>
        <DataTable<StockRow>
          rowKey="key"
          dataSource={visible}
          pageSize={10}
          emptyText={rows.length ? "No stock rows match." : "No stock recorded yet."}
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
            { title: "Reorder at", dataIndex: "reorderPoint", align: "right", render: (v: number, r) => <Button type="link" size="small" className="tabular" onClick={() => { setReorder(r); reorderForm.setFieldsValue({ reorderPoint: v }); }}>{v}</Button> },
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
          <p className="mt-2 text-xs text-muted">Transfers between branches are not available yet; use an adjustment at each branch.</p>
        </div>
      </Panel>

      <Modal
        title={adjust ? `Adjust stock: ${adjust.name}` : "Adjust stock"}
        open={!!adjust}
        okText="Apply adjustment"
        confirmLoading={busy}
        onCancel={() => setAdjust(null)}
        destroyOnHidden
        afterClose={() => adjustForm.resetFields()}
        onOk={async () => {
          const v = await adjustForm.validateFields();
          if (!adjust) return;
          const r = await exec(() => adjustStockAction({ productId: adjust.productId, branchId: adjust.branchId, delta: v.delta, reason: v.reason }), `${adjust.name} at ${adjust.branchName} adjusted by ${v.delta > 0 ? "+" : ""}${v.delta}.`);
          if (r.ok) setAdjust(null);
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
              <InputNumber className="w-full" precision={0} />
            </Form.Item>
            <Form.Item name="reason" label="Reason" rules={[{ required: true, whitespace: true, message: "A reason is required for the audit log" }]}>
              <Input.TextArea rows={2} maxLength={200} placeholder="Cycle count, damaged, received without PO..." />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title={reorder ? `Reorder point: ${reorder.name}` : "Reorder point"}
        open={!!reorder}
        okText="Save"
        confirmLoading={busy}
        onCancel={() => setReorder(null)}
        destroyOnHidden
        onOk={async () => {
          const v = await reorderForm.validateFields();
          if (!reorder) return;
          const r = await exec(() => setReorderPointAction(reorder.id, v.reorderPoint), "Reorder point updated.");
          if (r.ok) setReorder(null);
        }}
      >
        <Form form={reorderForm} layout="vertical">
          <Form.Item name="reorderPoint" label="Alert when available stock is at or below" rules={[{ required: true, message: "Enter a number" }]}><InputNumber min={0} precision={0} className="w-full" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
