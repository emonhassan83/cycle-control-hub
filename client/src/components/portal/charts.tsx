"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { chartColors, chartFormatters, type ChartFormat } from "./chart-format";

export { chartColors, type ChartFormat };

const axis = { fontSize: 11, fill: "#5c636e" };
const tooltipStyle = { borderRadius: 4, border: "1px solid #e4dfd5", fontSize: 12 };

/** `format` (serializable) is for Server Components; `valueFormat` (function) only works from client components. */
const pickFormat = (format?: ChartFormat, valueFormat?: (v: number) => string) =>
  valueFormat ?? (format ? chartFormatters[format] : (v: number) => String(v));

export function TrendChart({
  data,
  series,
  height = 260,
  format,
  valueFormat: vf,
}: {
  data: Record<string, string | number>[];
  /** keys in data to plot; first key on x axis must be `label` */
  series: { key: string; name: string }[];
  height?: number;
  format?: ChartFormat;
  valueFormat?: (v: number) => string;
}) {
  const valueFormat = pickFormat(format, vf);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s, i) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={chartColors[i]} stopOpacity={0.25} />
                <stop offset="1" stopColor={chartColors[i]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke="#ece7dd" vertical={false} />
          <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
          <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => valueFormat(Number(v))} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => valueFormat(Number(v))} />
          {series.map((s, i) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={chartColors[i]} strokeWidth={2} fill={`url(#fill-${s.key})`} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarsChart({
  data,
  series,
  height = 260,
  layout = "horizontal",
  format,
  valueFormat: vf,
}: {
  data: Record<string, string | number>[];
  series: { key: string; name: string }[];
  height?: number;
  layout?: "horizontal" | "vertical";
  format?: ChartFormat;
  valueFormat?: (v: number) => string;
}) {
  const valueFormat = pickFormat(format, vf);
  const vertical = layout === "vertical";
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={vertical ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#ece7dd" vertical={vertical} horizontal={!vertical} />
          {vertical ? (
            <>
              <XAxis type="number" tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => valueFormat(Number(v))} />
              <YAxis type="category" dataKey="label" tick={axis} axisLine={false} tickLine={false} width={110} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => valueFormat(Number(v))} />
            </>
          )}
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#f5f2ec" }} formatter={(v) => valueFormat(Number(v))} />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={chartColors[i]} radius={vertical ? [0, 3, 3, 0] : [3, 3, 0, 0]} maxBarSize={36} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({ data, height = 220 }: { data: { name: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="90%" paddingAngle={2} stroke="none">
            {data.map((_, i) => (
              <Cell key={i} fill={chartColors[i % chartColors.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
