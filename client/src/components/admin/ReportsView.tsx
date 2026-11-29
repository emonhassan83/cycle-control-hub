"use client";

import { useMemo, useState } from "react";
import { App, Button, DatePicker } from "antd";
import { Download } from "lucide-react";
import { BarsChart, TrendChart } from "@/components/portal/charts";
import { Panel, StatCard } from "@/components/portal/ui";
import type { MonthPoint } from "@/lib/data/admin-types";
import { formatPrice } from "@/lib/utils";
import { downloadCsv } from "./shared";

type Key = "order" | "booking" | "work_order" | "subscription" | "total";

export function ReportsView({ series }: { series: MonthPoint[] }) {
  const { message } = App.useApp();
  const [range, setRange] = useState<[string, string] | null>(null);

  const data = useMemo(() => (range ? series.filter((p) => p.month >= range[0] && p.month <= range[1]) : series), [series, range]);
  const sum = (k: Key) => data.reduce((s, p) => s + p[k], 0);

  const exportCsv = () => {
    if (data.length === 0) return message.warning("No rows in the selected range");
    downloadCsv("cyclehub-report.csv", [
      ["Month", "Total paid", "Parts and gear orders", "Rentals", "Service", "Subscriptions"],
      ...data.map((p) => [p.month, p.total, p.order, p.booking, p.work_order, p.subscription]),
    ]);
    message.success("Report exported");
  };

  const empty = sum("total") === 0;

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
        <Button type="primary" icon={<Download className="h-4 w-4" />} onClick={exportCsv} className="sm:ml-auto">Export CSV</Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Parts & gear" value={formatPrice(sum("order"))} />
        <StatCard label="Rentals" value={formatPrice(sum("booking"))} />
        <StatCard label="Service" value={formatPrice(sum("work_order"))} />
        <StatCard label="Subscriptions" value={formatPrice(sum("subscription"))} />
      </div>

      {data.length === 0 ? (
        <Panel className="mt-6"><p className="py-10 text-center text-sm text-muted">No data in this range. Pick months within the last 12.</p></Panel>
      ) : (
        <>
          {empty && <p className="mt-6 rounded-md border border-line bg-bone p-4 text-sm text-muted">No paid transactions in this period yet. Charts fill in as customers pay.</p>}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title="Total paid volume" description="All payment types, by month">
              <TrendChart data={data.map((p) => ({ label: p.label, total: p.total }))} series={[{ key: "total", name: "Paid volume" }]} format="usdCompact" height={240} />
            </Panel>
            <Panel title="Rentals report" description="Rental booking revenue by month">
              <TrendChart data={data.map((p) => ({ label: p.label, booking: p.booking }))} series={[{ key: "booking", name: "Rentals" }]} format="usdCompact" height={240} />
            </Panel>
            <Panel title="Parts report" description="Parts and gear order revenue by month">
              <BarsChart data={data.map((p) => ({ label: p.label, order: p.order }))} series={[{ key: "order", name: "Parts & gear" }]} format="usdCompact" height={240} />
            </Panel>
            <Panel title="Service report" description="Maintenance revenue by month">
              <BarsChart data={data.map((p) => ({ label: p.label, work_order: p.work_order }))} series={[{ key: "work_order", name: "Service" }]} format="usdCompact" height={240} />
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
