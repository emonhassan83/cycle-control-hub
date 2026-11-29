"use client";

import { BarsChart, DonutChart, TrendChart } from "@/components/portal/charts";
import { compactUsd } from "./kit";

type Row = Record<string, string | number>;
type Series = { key: string; name: string }[];

/** Server pages cannot pass formatter functions to client charts, so these wrappers bind the formatters. */
export function MoneyTrend({ data, series, height }: { data: Row[]; series: Series; height?: number }) {
  return <TrendChart data={data} series={series} height={height} valueFormat={compactUsd} />;
}

export function MoneyBars({ data, series, height, layout }: { data: Row[]; series: Series; height?: number; layout?: "horizontal" | "vertical" }) {
  return <BarsChart data={data} series={series} height={height} layout={layout} valueFormat={compactUsd} />;
}

export function PercentBars({ data, series, height, layout }: { data: Row[]; series: Series; height?: number; layout?: "horizontal" | "vertical" }) {
  return <BarsChart data={data} series={series} height={height} layout={layout} valueFormat={(v) => `${v}%`} />;
}

export function CountBars({ data, series, height, layout }: { data: Row[]; series: Series; height?: number; layout?: "horizontal" | "vertical" }) {
  return <BarsChart data={data} series={series} height={height} layout={layout} />;
}

export function Donut({ data, height }: { data: { name: string; value: number }[]; height?: number }) {
  return <DonutChart data={data} height={height} />;
}
