import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { cn, titleCase } from "@/lib/utils";

/* ----------------------------------------------------------- PageHeader */

export function PageHeader({
  title,
  description,
  actions,
  crumbs,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: { label: string; href?: string }[];
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between">
      <div>
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-2">
            <ol className="flex flex-wrap items-center gap-1 text-xs text-muted">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden="true" />}
                  {c.href ? <Link href={c.href} className="hover:text-ink">{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------- StatCard */

export function StatCard({
  label,
  value,
  delta,
  hint,
  icon,
  tone = "light",
}: {
  label: string;
  value: React.ReactNode;
  /** Percent change vs previous period, e.g. 12.4 or -3.1 */
  delta?: number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "light" | "dark";
}) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className={cn("rounded-md border p-5", tone === "dark" ? "border-ink bg-ink text-white" : "border-line bg-white")}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-xs font-semibold uppercase tracking-[0.1em]", tone === "dark" ? "text-white/60" : "text-muted")}>{label}</p>
        {icon && <span className={tone === "dark" ? "text-brass" : "text-brass-strong"}>{icon}</span>}
      </div>
      <p className="tabular mt-3 text-3xl font-bold tracking-tight">{value}</p>
      <div className="mt-2 flex items-center gap-2 text-xs">
        {delta !== undefined && (
          <span className={cn("inline-flex items-center gap-0.5 font-semibold", up ? "text-trail" : "text-signal")}>
            {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
        {hint && <span className={tone === "dark" ? "text-white/50" : "text-muted"}>{hint}</span>}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Panel */

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-md border border-line bg-white", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            {title && <h2 className="text-[15px] font-bold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ----------------------------------------------------------- StatusTag */

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brass";

const toneClass: Record<Tone, string> = {
  neutral: "bg-bone text-ink",
  info: "bg-[#e3ecf8] text-[#234a85]",
  success: "bg-trail-soft text-trail",
  warning: "bg-caution-soft text-[#8a520f]",
  danger: "bg-signal-soft text-signal",
  brass: "bg-brass-soft text-[#6b5216]",
};

/** Maps every status string used across bookings, orders, work orders, units, orgs and payments. */
const statusTone: Record<string, Tone> = {
  // generic
  active: "success", approved: "success", succeeded: "success", completed: "success", delivered: "success", paid: "success", available: "success", pass: "success", released: "success",
  pending: "warning", pending_payment: "warning", invited: "warning", requested: "warning", awaiting_parts: "warning", low_stock: "warning", attention: "warning", reserved: "warning", held: "brass",
  confirmed: "info", processing: "info", scheduled: "info", inspecting: "info", in_progress: "info", shipped: "info", rented: "info", checked_out: "info", quality_check: "brass", ready: "brass", ready_for_pickup: "brass", for_sale: "brass", captured: "brass",
  cancelled: "neutral", returned: "neutral", draft: "neutral", retired: "neutral", none: "neutral", sold: "neutral", not_started: "neutral",
  ordered: "info", received: "success", rejected: "danger",
  processed: "success", duplicate_ignored: "neutral", hidden: "neutral", flagged: "danger",
  blocked: "danger", suspended: "danger", failed: "danger", fail: "danger", refunded: "danger", partially_refunded: "warning", maintenance: "warning", restricted: "danger", out_of_stock: "danger",
};

export function StatusTag({ status, label, className }: { status: string; label?: string; className?: string }) {
  const tone = statusTone[status] ?? "neutral";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-semibold", toneClass[tone], className)}>
      {label ?? titleCase(status)}
    </span>
  );
}
