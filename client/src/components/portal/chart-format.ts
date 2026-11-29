/** Chart palette: ink for primary series, brass for secondary, then muted tones. Plain module so Server Components can import it. */
export const chartColors = ["#1c1f24", "#c9a24a", "#3e8e5e", "#8a919c", "#2f5fa8", "#d7362b"];

/** Serializable formatter names, so Server Components can configure client charts (functions can't cross the boundary). */
export type ChartFormat = "number" | "usd" | "usdCompact" | "percent";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdCompact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const num = new Intl.NumberFormat("en-US");

export const chartFormatters: Record<ChartFormat, (v: number) => string> = {
  number: (v) => num.format(v),
  usd: (v) => usd.format(v),
  usdCompact: (v) => usdCompact.format(v),
  percent: (v) => `${v}%`,
};
