"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, DatePicker, Form, Input, InputNumber, Select } from "antd";
import { useState } from "react";
import { Panel } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";
import { DataTable } from "./kit";

export interface RateRow {
  id: string;
  model: string;
  branchName: string;
  dailyRate: number;
  weeklyRate: number;
  deposit: number;
  mileageLimitPerDay: number;
  overagePerMile: number;
}
export interface SeasonRow {
  id: string;
  name: string;
  start: string;
  end: string;
  adjustmentPct: number;
}
export interface DiscountRow {
  id: string;
  minDays: number;
  discountPct: number;
}
export interface InsuranceRow {
  tier: string;
  name: string;
  pricePerDay: number;
  deductible: number;
}

type NumKey = "dailyRate" | "weeklyRate" | "deposit" | "mileageLimitPerDay" | "overagePerMile";

export function RatesClient({
  rates,
  seasons,
  discounts,
  insurance,
  today,
}: {
  rates: RateRow[];
  seasons: SeasonRow[];
  discounts: DiscountRow[];
  insurance: InsuranceRow[];
  today: string;
}) {
  const { message } = App.useApp();
  const [rows, setRows] = useState(rates);
  const [dirty, setDirty] = useState(false);
  const [seasonRows, setSeasonRows] = useState(seasons);
  const [discountRows, setDiscountRows] = useState(discounts);
  const [ins, setIns] = useState(insurance);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [form] = Form.useForm<{ name: string; range: [{ format: (f: string) => string }, { format: (f: string) => string }]; adjustmentPct: number }>();

  const [previewId, setPreviewId] = useState(rates[0]?.id);
  const [days, setDays] = useState<number>(5);
  const [startDate, setStartDate] = useState(today);
  const [tier, setTier] = useState(insurance[0]?.tier);

  const setCell = (id: string, key: NumKey, v: number | null) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [key]: v ?? 0 } : r)));
    setDirty(true);
  };
  const numCol = (title: string, key: NumKey, step = 1, prefix = "$") => ({
    title,
    dataIndex: key,
    render: (_: unknown, r: RateRow) => (
      <InputNumber aria-label={`${title} for ${r.model} at ${r.branchName}`} size="small" min={0} step={step} prefix={prefix || undefined} value={r[key]} onChange={(v) => setCell(r.id, key, v)} className="w-24" />
    ),
  });

  const preview = (() => {
    const r = rows.find((x) => x.id === previewId);
    if (!r || !days) return null;
    const weeks = Math.floor(days / 7);
    const base = weeks * r.weeklyRate + (days % 7) * r.dailyRate;
    const season = seasonRows.find((s) => startDate >= s.start && startDate <= s.end);
    const seasonAmt = season ? (base * season.adjustmentPct) / 100 : 0;
    const disc = [...discountRows].sort((a, b) => b.minDays - a.minDays).find((d) => days >= d.minDays);
    const discAmt = disc ? -((base + seasonAmt) * disc.discountPct) / 100 : 0;
    const insRow = ins.find((i) => i.tier === tier);
    const insAmt = (insRow?.pricePerDay ?? 0) * days;
    return { base, season, seasonAmt, disc, discAmt, insRow, insAmt, total: base + seasonAmt + discAmt + insAmt, deposit: r.deposit };
  })();

  return (
    <div className="space-y-6">
      <Panel
        title="Rates & rules by model and branch"
        description="Edit any cell, then save. Weekly rate applies per full 7 days."
        action={<Button type="primary" disabled={!dirty} onClick={() => { setDirty(false); message.success("Rates saved."); }}>Save changes</Button>}
        bodyClassName="p-0"
      >
        <DataTable<RateRow>
          rowKey="id"
          dataSource={rows}
          pageSize={10}
          columns={[
            { title: "Model", dataIndex: "model", render: (v: string) => <b>{v}</b> },
            { title: "Branch", dataIndex: "branchName" },
            numCol("Daily", "dailyRate"),
            numCol("Weekly", "weeklyRate"),
            numCol("Deposit", "deposit", 50),
            numCol("Miles/day", "mileageLimitPerDay", 10, ""),
            numCol("Overage/mi", "overagePerMile", 0.05),
          ]}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title="Seasonal rules"
          bodyClassName="p-0"
          action={<Button size="small" onClick={() => setSeasonOpen(true)}>Add rule</Button>}
        >
          <DataTable<SeasonRow>
            rowKey="id"
            dataSource={seasonRows}
            emptyText="No seasonal rules."
            columns={[
              { title: "Name", dataIndex: "name" },
              { title: "Dates", render: (_, r) => `${formatDate(r.start, { month: "short", day: "numeric" })} to ${formatDate(r.end, { month: "short", day: "numeric", year: "numeric" })}` },
              { title: "Adjust", dataIndex: "adjustmentPct", render: (v: number) => <span className={v >= 0 ? "text-signal" : "text-trail"}>{v > 0 ? "+" : ""}{v}%</span> },
              { title: "", render: (_, r) => <Button type="link" danger size="small" onClick={() => setSeasonRows((s) => s.filter((x) => x.id !== r.id))}>Remove</Button> },
            ]}
          />
        </Panel>
        <Panel title="Duration discounts" bodyClassName="p-0">
          <DataTable<DiscountRow>
            rowKey="id"
            dataSource={discountRows}
            pagination={false}
            columns={[
              { title: "Rental length", dataIndex: "minDays", render: (v: number) => `${v}+ days` },
              {
                title: "Discount",
                dataIndex: "discountPct",
                render: (v: number, r) => (
                  <InputNumber aria-label={`Discount for ${r.minDays}+ days`} size="small" min={0} max={90} suffix="%" value={v} onChange={(n) => setDiscountRows((d) => d.map((x) => (x.id === r.id ? { ...x, discountPct: n ?? 0 } : x)))} className="w-24" />
                ),
              },
            ]}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Insurance tiers" description="Per-day price charged on top of the rental." bodyClassName="p-0">
          <DataTable<InsuranceRow>
            rowKey="tier"
            dataSource={ins}
            pagination={false}
            columns={[
              { title: "Tier", dataIndex: "name" },
              { title: "Deductible", dataIndex: "deductible", render: (v: number) => formatPrice(v) },
              {
                title: "Price / day",
                dataIndex: "pricePerDay",
                render: (v: number, r) => (
                  <InputNumber aria-label={`${r.name} price per day`} size="small" min={0} prefix="$" value={v} onChange={(n) => setIns((i) => i.map((x) => (x.tier === r.tier ? { ...x, pricePerDay: n ?? 0 } : x)))} className="w-24" />
                ),
              },
            ]}
          />
        </Panel>

        <Panel title="Price preview" description="Computed from the rates above as the customer would see it.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              aria-label="Model and branch"
              value={previewId}
              onChange={setPreviewId}
              options={rows.map((r) => ({ value: r.id, label: `${r.model} · ${r.branchName}` }))}
              className="sm:col-span-2"
            />
            <InputNumber aria-label="Number of days" min={1} max={60} value={days} onChange={(v) => setDays(v ?? 1)} suffix="days" className="w-full" />
            <Select aria-label="Insurance tier" value={tier} onChange={setTier} options={ins.map((i) => ({ value: i.tier, label: i.name }))} />
            <DatePicker
              aria-label="Start date"
              className="w-full sm:col-span-2"
              allowClear={false}
              onChange={(_, s) => typeof s === "string" && s && setStartDate(s)}
              placeholder={`Start date (${formatDate(today)})`}
            />
          </div>
          {preview && (
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Base ({days} days)</dt><dd className="tabular">{formatPrice(preview.base)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Season{preview.season ? `: ${preview.season.name}` : ""}</dt><dd className="tabular">{formatPrice(preview.seasonAmt, { cents: true })}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Duration discount{preview.disc ? ` (${preview.disc.discountPct}%)` : ""}</dt><dd className="tabular">{formatPrice(preview.discAmt, { cents: true })}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">{preview.insRow?.name}</dt><dd className="tabular">{formatPrice(preview.insAmt)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(preview.total, { cents: true })}</dd></div>
              <div className="flex justify-between text-xs text-muted"><dt>Refundable deposit hold</dt><dd className="tabular">{formatPrice(preview.deposit)}</dd></div>
            </dl>
          )}
        </Panel>
      </div>

      <ClientModal
        title="Add seasonal rule"
        open={seasonOpen}
        onCancel={() => setSeasonOpen(false)}
        okText="Add rule"
        onOk={async () => {
          const v = await form.validateFields();
          setSeasonRows((s) => [...s, { id: `sr_new_${s.length + 1}`, name: v.name, start: v.range[0].format("YYYY-MM-DD"), end: v.range[1].format("YYYY-MM-DD"), adjustmentPct: v.adjustmentPct }]);
          form.resetFields();
          setSeasonOpen(false);
          message.success("Seasonal rule added.");
        }}
        destroyOnHidden
        forceRender
      >
        <Form form={form} layout="vertical" initialValues={{ adjustmentPct: 10 }}>
          <Form.Item name="name" label="Rule name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="range" label="Date range" rules={[{ required: true, message: "Choose a date range" }]}><DatePicker.RangePicker className="w-full" /></Form.Item>
          <Form.Item name="adjustmentPct" label="Price adjustment (%)" rules={[{ required: true, message: "Enter a percentage" }, { type: "number", min: -50, max: 100, message: "Between -50 and 100" }]}>
            <InputNumber className="w-full" suffix="%" />
          </Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
