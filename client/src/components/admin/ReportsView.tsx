"use client";

import { useMemo, useState } from "react";
import { App, Button, DatePicker } from "antd";
import { Download } from "lucide-react";
import { BarsChart, TrendChart } from "@/components/portal/charts";
import { Panel, StatCard } from "@/components/portal/ui";
import type { MonthPoint } from "@/lib/mock/admin";
import { formatPrice } from "@/lib/utils";
import { downloadCsv } from "./shared";

const compact = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`);
const pct = (v: number) => `${v}%`;

export function ReportsView({ series }: { series: MonthPoint[] }) {
  const { message } = App.useApp();
  const [range, setRange] = useState<[string, string] | null>(null);

  const data = useMemo(
    () => (range ? series.filter((p) => p.month >= range[0] && p.month <= range[1]) : series),
    [series, range],
  );
  const sum = (k: keyof Pick<MonthPoint, "sales" | "rentals" | "parts" | "service" | "gmv" | "revenue">) => data.reduce((s, p) => s + p[k], 0);
  // Mock utilisation: share of fleet-days rented, scaled from rental revenue.
  const utilisation = data.map((p) => ({ label: p.label, utilisation: Math.min(94, Math.round(p.rentals / 1700)) }));
  const avgUtil = utilisation.length ? Math.round(utilisation.reduce((s, u) => s + u.utilisation, 0) / utilisation.length) : 0;

  const exportCsv = () => {
    if (data.length === 0) return message.warning("No rows in the selected range");
    downloadCsv("cyclehub-report.csv", [
      ["Month", "GMV", "Platform revenue", "Rentals", "Motorcycle sales", "Parts", "Service"],
      ...data.map((p) => [p.month, p.gmv, p.revenue, p.rentals, p.sales, p.parts, p.service]),
    ]);
    message.success("Report exported");
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <DatePicker.RangePicker
          picker="month"
          allowClear
          aria-label="Report date range"
          onChange={(v) => setRange(v && v[0] && v[1] ? [v[0].format("YYYY-MM"), v[1].format("YYYY-MM")] : null)}
          className="w-full sm:w-auto"
        />
        <p className="text-xs text-muted">{range ? `${data.length} month(s) selected` : "All 12 months"}</p>
        <Button type="primary" icon={<Download className="h-4 w-4" />} onClick={exportCsv} className="sm:ml-auto">
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Motorcycle sales" value={formatPrice(sum("sales"))} />
        <StatCard label="Rentals" value={formatPrice(sum("rentals"))} />
        <StatCard label="Parts & gear" value={formatPrice(sum("parts"))} />
        <StatCard label="Service" value={formatPrice(sum("service"))} />
      </div>

      {data.length === 0 ? (
        <Panel className="mt-6"><p className="py-10 text-center text-sm text-muted">No data in this range. Pick months within the last 12.</p></Panel>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Sales report" description="Motorcycle sales revenue by month">
            <TrendChart data={data.map((p) => ({ label: p.label, sales: p.sales }))} series={[{ key: "sales", name: "Sales" }]} valueFormat={compact} height={240} />
          </Panel>
          <Panel title="Rentals utilisation" description={`Average fleet utilisation ${avgUtil}%`}>
            <TrendChart data={utilisation} series={[{ key: "utilisation", name: "Utilisation" }]} valueFormat={pct} height={240} />
          </Panel>
          <Panel title="Parts report" description="Parts and gear revenue by month">
            <BarsChart data={data.map((p) => ({ label: p.label, parts: p.parts }))} series={[{ key: "parts", name: "Parts" }]} valueFormat={compact} height={240} />
          </Panel>
          <Panel title="Service report" description="Maintenance revenue by month">
            <BarsChart data={data.map((p) => ({ label: p.label, service: p.service }))} series={[{ key: "service", name: "Service" }]} valueFormat={compact} height={240} />
          </Panel>
        </div>
      )}
    </>
  );
}
