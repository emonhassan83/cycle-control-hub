"use client";

import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, DatePicker, Form, Input, InputNumber, Select } from "antd";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { createExtraAction, createRateAction, deleteExtraAction, deleteRateAction, updateExtraAction, updateRateAction } from "@/lib/actions/business";
import type { ExtraRow, RateRow } from "@/lib/data/business";
import { formatDate, formatPrice } from "@/lib/utils";
import { DataTable, useExec, type Option } from "./kit";

type NumKey = "dailyRate" | "weeklyRate" | "deposit" | "mileageLimitPerDay" | "overagePerMile";
type Edits = Record<string, Partial<Pick<RateRow, NumKey>>>;

const mmdd = (iso: string) => iso.slice(5, 10);
/** MM-DD windows may wrap the new year. */
const inWindow = (md: string, from: string, to: string) => (from <= to ? md >= from && md <= to : md >= from || md <= to);

export function RatesClient({ rates, extras, branches, models, today }: { rates: RateRow[]; extras: ExtraRow[]; branches: Option[]; models: Option[]; today: string }) {
  const { modal, message } = App.useApp();
  const { busy, exec } = useExec();
  const [edits, setEdits] = useState<Edits>({});
  const [rateOpen, setRateOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [seasonFor, setSeasonFor] = useState<RateRow | null>(null);
  const [rateForm] = Form.useForm();
  const [extraForm] = Form.useForm();
  const [seasonForm] = Form.useForm<{ windows: { from: string; to: string; multiplier: number }[] }>();
  const extraKind = Form.useWatch("kind", extraForm);

  const rows = rates.map((r) => ({ ...r, ...edits[r.id] }));
  const dirty = Object.keys(edits).length > 0;
  const insurance = extras.filter((e) => e.kind === "insurance");
  const addons = extras.filter((e) => e.kind === "addon");

  const [previewId, setPreviewId] = useState<string | undefined>(rates[0]?.id);
  const [days, setDays] = useState<number>(5);
  const [startDate, setStartDate] = useState(today);
  const [tier, setTier] = useState<string | undefined>(insurance[0]?.id);

  const setCell = (id: string, key: NumKey, v: number | null) => setEdits((e) => ({ ...e, [id]: { ...e[id], [key]: v ?? 0 } }));
  const numCol = (title: string, key: NumKey, step = 1, prefix = "$") => ({
    title,
    dataIndex: key,
    render: (_: unknown, r: RateRow) => (
      <InputNumber aria-label={`${title} for ${r.model} at ${r.branchName}`} size="small" min={0} step={step} prefix={prefix || undefined} value={r[key]} onChange={(v) => setCell(r.id, key, v)} className="w-24" />
    ),
  });

  const saveAll = async () => {
    for (const [id, patch] of Object.entries(edits)) {
      const r = await exec(() => updateRateAction(id, patch));
      if (!r.ok) return;
    }
    setEdits({});
    message.success("Rates saved.");
  };

  const removeRate = (r: RateRow) =>
    modal.confirm({
      title: `Delete the ${r.model} rate at ${r.branchName}?`,
      content: "The bike can no longer be booked at this branch until you add a rate again. Existing bookings are not affected.",
      okText: "Delete",
      okButtonProps: { danger: true },
      onOk: async () => {
        const res = await exec(() => deleteRateAction(r.id), "Rate deleted.");
        if (!res.ok) throw new Error("delete failed");
      },
    });

  const preview = (() => {
    const r = rows.find((x) => x.id === previewId);
    if (!r || !days) return null;
    const weeks = Math.floor(days / 7);
    const base = weeks * r.weeklyRate + (days % 7) * r.dailyRate;
    const season = r.seasonal.find((s) => inWindow(mmdd(startDate), s.from, s.to));
    const seasonAmt = season ? base * (season.multiplier - 1) : 0;
    const insRow = insurance.find((i) => i.id === tier);
    const insAmt = (insRow?.pricePerDay ?? 0) * days;
    return { base, season, seasonAmt, insRow, insAmt, total: base + seasonAmt + insAmt, deposit: r.deposit };
  })();

  return (
    <div className="space-y-6">
      <Panel
        title="Rates & rules by model and branch"
        description="Edit any cell, then save. Weekly rate applies per full 7 days."
        action={
          <div className="flex gap-2">
            <Button size="small" onClick={() => setRateOpen(true)}>Add rate</Button>
            <Button type="primary" size="small" loading={busy} disabled={!dirty} onClick={saveAll}>Save changes</Button>
          </div>
        }
        bodyClassName="p-0"
      >
        <DataTable<RateRow>
          rowKey="id"
          dataSource={rows}
          pageSize={10}
          emptyText="No rental rates yet. Add a rate to make a model bookable at a branch."
          columns={[
            { title: "Model", dataIndex: "model", render: (v: string, r) => <div><b>{v}</b>{!r.active && <div className="text-xs text-muted">Inactive</div>}</div> },
            { title: "Branch", dataIndex: "branchName" },
            numCol("Daily", "dailyRate"),
            numCol("Weekly", "weeklyRate"),
            numCol("Deposit", "deposit", 50),
            numCol("Miles/day", "mileageLimitPerDay", 10, ""),
            numCol("Overage/mi", "overagePerMile", 0.05),
            {
              title: "",
              render: (_, r) => (
                <div className="flex gap-1">
                  <Button size="small" onClick={() => { setSeasonFor(r); seasonForm.setFieldsValue({ windows: r.seasonal }); }}>Seasonal ({r.seasonal.length})</Button>
                  <Button size="small" disabled={busy} onClick={() => exec(() => updateRateAction(r.id, { active: !r.active }), r.active ? "Rate deactivated." : "Rate activated.")}>{r.active ? "Pause" : "Resume"}</Button>
                  <Button size="small" danger aria-label="Delete rate" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => removeRate(r)} />
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Seasonal pricing" bodyClassName="p-0" description="Price multipliers per rate, set with the Seasonal button on each row.">
          <DataTable<{ key: string; rate: string; from: string; to: string; multiplier: number }>
            rowKey="key"
            dataSource={rows.flatMap((r) => r.seasonal.map((s, i) => ({ key: `${r.id}-${i}`, rate: `${r.model} · ${r.branchName}`, ...s })))}
            emptyText="No seasonal windows."
            columns={[
              { title: "Rate", dataIndex: "rate" },
              { title: "Window", render: (_, r) => `${r.from} to ${r.to}` },
              { title: "Adjust", dataIndex: "multiplier", render: (v: number) => <span className={v >= 1 ? "text-signal" : "text-trail"}>{v >= 1 ? "+" : ""}{Math.round((v - 1) * 100)}%</span> },
            ]}
          />
        </Panel>
        <Panel title="Duration discounts">
          <p className="text-sm text-muted">Automatic discounts for longer rentals are not available yet. Use the weekly rate to reward longer trips.</p>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title="Insurance & add-ons"
          description="Per-day prices charged on top of the rental."
          bodyClassName="p-0"
          action={<Button size="small" onClick={() => setExtraOpen(true)}>Add extra</Button>}
        >
          <DataTable<ExtraRow>
            rowKey="id"
            dataSource={[...insurance, ...addons]}
            pagination={false}
            emptyText="No add-ons or insurance tiers yet."
            columns={[
              { title: "Name", dataIndex: "name", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.kind === "insurance" ? `Insurance${r.deductible ? ` · ${formatPrice(r.deductible)} deductible` : ""}` : "Add-on"}</div></div> },
              {
                title: "Price / day",
                dataIndex: "pricePerDay",
                render: (v: number, r) => (
                  <InputNumber
                    key={`${r.id}-${v}`}
                    aria-label={`${r.name} price per day`}
                    size="small"
                    min={0}
                    prefix="$"
                    defaultValue={v}
                    className="w-24"
                    onBlur={(e) => {
                      const n = Number(e.target.value.replace(/[^0-9.]/g, ""));
                      if (!Number.isNaN(n) && n !== v) exec(() => updateExtraAction(r.id, { pricePerDay: n }), `${r.name} price updated.`);
                    }}
                  />
                ),
              },
              { title: "Status", dataIndex: "active", render: (v: boolean) => <StatusTag status={v ? "active" : "hidden"} label={v ? "Active" : "Hidden"} /> },
              {
                title: "",
                render: (_, r) => (
                  <div className="flex gap-1">
                    <Button size="small" disabled={busy} onClick={() => exec(() => updateExtraAction(r.id, { active: !r.active }), r.active ? "Hidden from customers." : "Visible to customers.")}>{r.active ? "Hide" : "Show"}</Button>
                    <Button size="small" danger disabled={busy} aria-label={`Delete ${r.name}`} icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => exec(() => deleteExtraAction(r.id), `${r.name} deleted.`)} />
                  </div>
                ),
              },
            ]}
          />
        </Panel>

        <Panel title="Price preview" description="Computed from the rates above as the customer would see it.">
          {rows.length === 0 ? (
            <p className="text-sm text-muted">Add a rate to preview pricing.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select aria-label="Model and branch" value={previewId} onChange={setPreviewId} options={rows.map((r) => ({ value: r.id, label: `${r.model} · ${r.branchName}` }))} className="sm:col-span-2" />
                <InputNumber aria-label="Number of days" min={1} max={60} value={days} onChange={(v) => setDays(v ?? 1)} suffix="days" className="w-full" />
                <Select aria-label="Insurance tier" allowClear placeholder="No insurance" value={tier} onChange={setTier} options={insurance.map((i) => ({ value: i.id, label: i.name }))} />
                <DatePicker aria-label="Start date" className="w-full sm:col-span-2" allowClear={false} onChange={(_, s) => typeof s === "string" && s && setStartDate(s)} placeholder={`Start date (${formatDate(today)})`} />
              </div>
              {preview && (
                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">Base ({days} days)</dt><dd className="tabular">{formatPrice(preview.base)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Season{preview.season ? ` (x${preview.season.multiplier})` : ""}</dt><dd className="tabular">{formatPrice(preview.seasonAmt, { cents: true })}</dd></div>
                  {preview.insRow && <div className="flex justify-between"><dt className="text-muted">{preview.insRow.name}</dt><dd className="tabular">{formatPrice(preview.insAmt)}</dd></div>}
                  <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(preview.total, { cents: true })}</dd></div>
                  <div className="flex justify-between text-xs text-muted"><dt>Refundable deposit hold</dt><dd className="tabular">{formatPrice(preview.deposit)}</dd></div>
                </dl>
              )}
            </>
          )}
        </Panel>
      </div>

      <ClientModal
        title="Add rental rate"
        open={rateOpen}
        okText="Add rate"
        confirmLoading={busy}
        onCancel={() => setRateOpen(false)}
        onOk={async () => {
          const v = await rateForm.validateFields();
          const r = await exec(() => createRateAction(v), "Rate added.");
          if (r.ok) {
            rateForm.resetFields();
            setRateOpen(false);
          }
        }}
        destroyOnHidden
        forceRender
      >
        <Form form={rateForm} layout="vertical">
          <Form.Item name="modelId" label="Model" rules={[{ required: true, message: "Select a model" }]}><Select showSearch optionFilterProp="label" options={models} /></Form.Item>
          <Form.Item name="branchId" label="Branch" rules={[{ required: true, message: "Select a branch" }]}><Select options={branches} /></Form.Item>
          <div className="grid grid-cols-3 gap-x-3">
            <Form.Item name="dailyRate" label="Daily" rules={[{ required: true, message: "Required" }]}><InputNumber min={1} prefix="$" className="w-full" /></Form.Item>
            <Form.Item name="weeklyRate" label="Weekly" rules={[{ required: true, message: "Required" }]}><InputNumber min={1} prefix="$" className="w-full" /></Form.Item>
            <Form.Item name="deposit" label="Deposit" rules={[{ required: true, message: "Required" }]}><InputNumber min={0} prefix="$" className="w-full" /></Form.Item>
          </div>
          <p className="text-xs text-muted">Mileage limit, overage and minimum age default to the branch rental rules.</p>
        </Form>
      </ClientModal>

      <ClientModal
        title="Add extra"
        open={extraOpen}
        okText="Add"
        confirmLoading={busy}
        onCancel={() => setExtraOpen(false)}
        onOk={async () => {
          const v = await extraForm.validateFields();
          const r = await exec(() => createExtraAction(v), "Extra added.");
          if (r.ok) {
            extraForm.resetFields();
            setExtraOpen(false);
          }
        }}
        destroyOnHidden
        forceRender
      >
        <Form form={extraForm} layout="vertical" initialValues={{ kind: "addon", tier: "basic" }}>
          <Form.Item name="kind" label="Type"><Select options={[{ value: "addon", label: "Add-on" }, { value: "insurance", label: "Insurance tier" }]} /></Form.Item>
          {extraKind === "insurance" ? (
            <Form.Item name="tier" label="Tier"><Select options={[{ value: "basic", label: "Basic" }, { value: "premium", label: "Premium" }]} /></Form.Item>
          ) : (
            <Form.Item name="code" label="Code" rules={[{ required: true, message: "Enter a short code, e.g. gps" }, { pattern: /^[a-z0-9_-]+$/, message: "Lowercase letters, numbers, - and _" }]}><Input /></Form.Item>
          )}
          <Form.Item name="name" label="Name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="description" label="Description"><Input /></Form.Item>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="pricePerDay" label="Price / day" rules={[{ required: true, message: "Required" }]}><InputNumber min={0} prefix="$" className="w-full" /></Form.Item>
            {extraKind === "insurance" && <Form.Item name="deductible" label="Deductible"><InputNumber min={0} prefix="$" className="w-full" /></Form.Item>}
          </div>
        </Form>
      </ClientModal>

      <ClientModal
        title={seasonFor ? `Seasonal pricing: ${seasonFor.model} · ${seasonFor.branchName}` : "Seasonal pricing"}
        open={!!seasonFor}
        okText="Save windows"
        confirmLoading={busy}
        onCancel={() => setSeasonFor(null)}
        onOk={async () => {
          const v = await seasonForm.validateFields();
          if (!seasonFor) return;
          const r = await exec(() => updateRateAction(seasonFor.id, { seasonal: (v.windows ?? []).map((w) => ({ from: w.from, to: w.to, multiplier: w.multiplier })) }), "Seasonal pricing saved.");
          if (r.ok) setSeasonFor(null);
        }}
        destroyOnHidden
        forceRender
      >
        <Form form={seasonForm} layout="vertical">
          <p className="mb-3 text-sm text-muted">Dates are month-day (MM-DD), inclusive, and may wrap the new year. A multiplier of 1.2 adds 20%.</p>
          <Form.List name="windows">
            {(fields, { add, remove }) => (
              <div className="space-y-2">
                {fields.map((f) => (
                  <div key={f.key} className="grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-2">
                    <Form.Item name={[f.name, "from"]} rules={[{ required: true, message: "From" }, { pattern: /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, message: "MM-DD" }]} className="!mb-0"><Input placeholder="From 06-01" /></Form.Item>
                    <Form.Item name={[f.name, "to"]} rules={[{ required: true, message: "To" }, { pattern: /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, message: "MM-DD" }]} className="!mb-0"><Input placeholder="To 08-31" /></Form.Item>
                    <Form.Item name={[f.name, "multiplier"]} rules={[{ required: true, message: "Multiplier" }]} className="!mb-0"><InputNumber min={0.5} max={3} step={0.05} placeholder="1.2" className="w-full" /></Form.Item>
                    <Button type="text" aria-label="Remove window" icon={<Trash2 className="h-4 w-4" />} onClick={() => remove(f.name)} />
                  </div>
                ))}
                <Button type="dashed" icon={<Plus className="h-4 w-4" />} onClick={() => add({ multiplier: 1.2 })}>Add window</Button>
              </div>
            )}
          </Form.List>
        </Form>
      </ClientModal>
    </div>
  );
}
