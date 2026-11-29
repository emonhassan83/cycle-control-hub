"use client";

import { Button, DatePicker, Descriptions, Drawer, Form, Input, Segmented, Select } from "antd";
import { ClientModal } from "@/components/portal/ClientModal";
import { createWorkOrderAction, setWorkOrderStatusAction, updateWorkOrderAction } from "@/lib/actions/business";
import type { WoRow } from "@/lib/data/business";
import { useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { DataTable, useExec, type Option } from "./kit";

const COLUMNS = ["requested", "scheduled", "inspecting", "awaiting_parts", "in_progress", "quality_check", "ready", "completed"];
const PRIORITIES = ["low", "normal", "high"].map((p) => ({ value: p, label: titleCase(p) }));
const prioClass = { high: "border-l-signal", normal: "border-l-brass", low: "border-l-line" };

export function MaintenanceClient({ rows, mechanics, branches }: { rows: WoRow[]; mechanics: Option[]; branches: Option[] }) {
  const { busy, exec } = useExec();
  const data = rows;
  const [newOpen, setNewOpen] = useState(false);
  const [newForm] = Form.useForm();
  const [view, setView] = useState<"board" | "table">("board");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = data.find((w) => w.id === openId) ?? null;

  const patch = (id: string, p: { mechanicId?: string; priority?: "low" | "normal" | "high"; scheduledFor?: string }, msg: string) => exec(() => updateWorkOrderAction(id, p), msg);
  const mechName = (id?: string) => mechanics.find((m) => m.value === id)?.label ?? "Unassigned";
  const labour = (w: WoRow) => w.laborHours * w.laborRate;
  const partsCost = (w: WoRow) => w.partsUsed.reduce((s, p) => s + p.quantity * p.unitCost, 0);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Button type="primary" onClick={() => setNewOpen(true)}>New work order</Button>
        <Segmented value={view} onChange={(v) => setView(v as "board" | "table")} options={[{ value: "board", label: "Board" }, { value: "table", label: "Table" }]} />
      </div>

      {view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {COLUMNS.map((col) => {
            const items = data.filter((w) => w.status === col);
            return (
              <section key={col} className="w-64 shrink-0 rounded-md border border-line bg-bone/60" aria-label={titleCase(col)}>
                <h3 className="flex items-center justify-between px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted">
                  {titleCase(col)} <span className="tabular rounded-sm bg-white px-1.5 py-0.5">{items.length}</span>
                </h3>
                <div className="space-y-2 p-2">
                  {items.length === 0 && <p className="px-1 py-3 text-center text-xs text-muted">Empty</p>}
                  {items.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setOpenId(w.id)}
                      className={`block w-full rounded-sm border border-line border-l-4 bg-white p-3 text-left text-sm shadow-sm hover:border-brass ${prioClass[w.priority]}`}
                    >
                      <span className="flex items-center justify-between"><b>{w.number}</b><span className="text-[11px] uppercase text-muted">{w.priority}</span></span>
                      <span className="mt-1 block truncate">{w.vehicle}</span>
                      <span className="mt-1 block text-xs text-muted">{mechName(w.mechanicId)} · {formatDate(w.scheduledFor, { month: "short", day: "numeric" })}</span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <DataTable<WoRow>
          rowKey="id"
          dataSource={data}
          emptyText="No work orders."
          onRow={(r) => ({ onClick: () => setOpenId(r.id), className: "cursor-pointer" })}
          columns={[
            { title: "WO", dataIndex: "number", render: (v: string) => <b>{v}</b> },
            { title: "Vehicle", dataIndex: "vehicle" },
            { title: "Branch", dataIndex: "branchName" },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
            { title: "Priority", dataIndex: "priority", render: (v: string) => titleCase(v) },
            { title: "Mechanic", dataIndex: "mechanicId", render: (v?: string) => mechName(v) },
            { title: "Scheduled", dataIndex: "scheduledFor", render: (v: string) => formatDate(v) },
          ]}
        />
      )}

      <Drawer open={!!open} onClose={() => setOpenId(null)} size={520} title={open ? `${open.number} · ${open.vehicle}` : ""} destroyOnHidden>
        {open && (
          <div className="space-y-6">
            <p className="text-sm">{open.complaint}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-muted">Mechanic
                <Select
                  className="mt-1 w-full"
                  placeholder="Assign mechanic"
                  value={open.mechanicId}
                  options={mechanics}
                  loading={busy}
                  onChange={(v) => patch(open.id, { mechanicId: v }, `${open.number} assigned to ${mechanics.find((m) => m.value === v)?.label ?? "mechanic"}.`)}
                />
              </label>
              <label className="text-xs font-semibold text-muted">Priority
                <Select className="mt-1 w-full" value={open.priority} options={PRIORITIES} onChange={(v) => patch(open.id, { priority: v }, `Priority set to ${v}.`)} />
              </label>
              <label className="text-xs font-semibold text-muted">Scheduled date
                <DatePicker className="mt-1 w-full" placeholder={formatDate(open.scheduledFor)} onChange={(_, s) => typeof s === "string" && s && patch(open.id, { scheduledFor: s }, `Rescheduled to ${formatDate(s)}.`)} />
              </label>
              <label className="text-xs font-semibold text-muted">Status
                <Select className="mt-1 w-full" value={open.status} options={COLUMNS.map((c) => ({ value: c, label: titleCase(c) }))} onChange={(v) => exec(() => setWorkOrderStatusAction(open.id, v), `Moved to ${titleCase(v)}.`)} />
              </label>
            </div>
            <div>
              <h3 className="eyebrow mb-2">Checklist</h3>
              <ul className="divide-y divide-line text-sm">
                {open.checklist.map((c) => (
                  <li key={c.label} className="flex items-center justify-between py-1.5"><span>{c.label}</span><StatusTag status={c.result} /></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="eyebrow mb-2">Parts used</h3>
              {open.partsUsed.length === 0 ? <p className="text-sm text-muted">No parts logged yet.</p> : (
                <ul className="divide-y divide-line text-sm">
                  {open.partsUsed.map((p) => (
                    <li key={p.name} className="flex justify-between py-1.5"><span>{p.quantity} x {p.name}</span><span className="tabular">{formatPrice(p.quantity * p.unitCost)}</span></li>
                  ))}
                </ul>
              )}
            </div>
            <Descriptions column={1} size="small" bordered items={[
              { key: "l", label: `Labour (${open.laborHours} h at ${formatPrice(open.laborRate)})`, children: formatPrice(labour(open)) },
              { key: "p", label: "Parts", children: formatPrice(partsCost(open)) },
              { key: "t", label: <b>Total</b>, children: <b>{formatPrice(labour(open) + partsCost(open))}</b> },
            ]} />
          </div>
        )}
      </Drawer>

      <ClientModal
        title="New work order"
        open={newOpen}
        okText="Create"
        confirmLoading={busy}
        onCancel={() => setNewOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await newForm.validateFields();
          const r = await exec(() => createWorkOrderAction({ branchId: v.branchId, vehicle: v.vehicle, complaint: v.complaint, priority: v.priority, mechanicId: v.mechanicId }), "Work order created.");
          if (r.ok) {
            newForm.resetFields();
            setNewOpen(false);
          }
        }}
      >
        <Form form={newForm} layout="vertical" initialValues={{ priority: "normal" }}>
          <Form.Item name="branchId" label="Branch" rules={[{ required: true, message: "Select a branch" }]}><Select options={branches} /></Form.Item>
          <Form.Item name="vehicle" label="Vehicle" rules={[{ required: true, message: "Describe the vehicle" }]}><Input placeholder="2024 BMW R 1300 GS" /></Form.Item>
          <Form.Item name="complaint" label="Work required" rules={[{ required: true, message: "Describe the work" }]}><Input.TextArea rows={3} maxLength={500} /></Form.Item>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="priority" label="Priority"><Select options={PRIORITIES} /></Form.Item>
            <Form.Item name="mechanicId" label="Mechanic"><Select allowClear options={mechanics} placeholder="Unassigned" /></Form.Item>
          </div>
        </Form>
      </ClientModal>
    </>
  );
}
