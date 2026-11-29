import { Star } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import type { StockState } from "@/types";

/* ---------------------------------------------------------------- Badge */

type BadgeTone = "neutral" | "brass" | "signal" | "trail" | "caution" | "dark";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-bone text-ink",
  brass: "bg-brass-soft text-[#6b5216]",
  signal: "bg-signal text-white",
  trail: "bg-trail-soft text-trail",
  caution: "bg-caution-soft text-[#8a520f]",
  dark: "bg-ink text-white",
};

export function Badge({ tone = "neutral", className, children }: { tone?: BadgeTone; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em]",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* --------------------------------------------------------- SectionHeading */

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  tone = "light",
  action,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <p className={cn("eyebrow mb-3", tone === "dark" ? "text-brass" : "text-brass-strong")}>{eyebrow}</p>}
        <h2 className={cn("display text-4xl sm:text-5xl lg:text-6xl", tone === "dark" ? "text-white" : "text-ink")}>{title}</h2>
        {description && (
          <p className={cn("mt-4 text-base leading-relaxed sm:text-lg", tone === "dark" ? "text-white/70" : "text-muted")}>
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- Price */

export function Price({
  amount,
  compareAt,
  suffix,
  className,
  size = "md",
}: {
  amount: number;
  compareAt?: number;
  suffix?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "text-sm", md: "text-lg", lg: "text-3xl" };
  return (
    <span className={cn("tabular inline-flex items-baseline gap-2", className)}>
      <span className={cn("font-bold", sizes[size], compareAt && "text-signal")}>{formatPrice(amount)}</span>
      {suffix && <span className="text-xs font-medium text-muted">{suffix}</span>}
      {compareAt && <span className="text-sm text-muted line-through">{formatPrice(compareAt)}</span>}
    </span>
  );
}

/* --------------------------------------------------------------- Rating */

export function Rating({ value, count, className, tone = "light" }: { value: number; count?: number; className?: string; tone?: "light" | "dark" }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)} aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn("h-3.5 w-3.5", i <= Math.round(value) ? "fill-brass text-brass" : tone === "dark" ? "text-white/25" : "text-ink/20")}
          />
        ))}
      </span>
      <span className={cn("tabular font-semibold", tone === "dark" ? "text-white" : "text-ink")}>{value.toFixed(1)}</span>
      {count !== undefined && <span className={tone === "dark" ? "text-white/60" : "text-muted"}>({count})</span>}
    </span>
  );
}

/* ----------------------------------------------------------- StockBadge */

const stockCopy: Record<StockState, { label: string; tone: BadgeTone }> = {
  in_stock: { label: "In stock", tone: "trail" },
  low_stock: { label: "Low stock", tone: "caution" },
  backorder: { label: "Backorder", tone: "neutral" },
  out_of_stock: { label: "Out of stock", tone: "signal" },
};

export function StockBadge({ state }: { state: StockState }) {
  const { label, tone } = stockCopy[state];
  return <Badge tone={tone}>{label}</Badge>;
}

/* ---------------------------------------------------------- EmptyState */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-md border border-dashed border-line px-6 py-16 text-center", className)}>
      {icon && <div className="mb-4 text-muted">{icon}</div>}
      <p className="text-lg font-semibold text-ink">{title}</p>
      {description && <p className="mt-2 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
