import { ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { Quote } from "./pricing";

export function PriceBreakdown({ quote }: { quote: Quote }) {
  return (
    <div>
      <ul className="divide-y divide-line text-sm">
        {quote.lines.map((l, i) => (
          <li key={`${l.label}-${i}`} className="flex items-start justify-between gap-4 py-2.5">
            <span>
              {l.label}
              {l.detail && <span className="block text-xs text-muted">{l.detail}</span>}
            </span>
            <span className="tabular font-semibold">{formatPrice(l.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-baseline justify-between border-t border-ink pt-4">
        <span className="text-sm font-bold uppercase tracking-[0.1em]">
          Total · {quote.days} {quote.days === 1 ? "day" : "days"}
        </span>
        <span className="tabular text-2xl font-bold">{formatPrice(quote.total)}</span>
      </div>
      <p className="mt-4 flex gap-2 rounded-sm bg-bone p-3 text-xs leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />
        <span>
          A {formatPrice(quote.deposit)} security deposit is <strong>held</strong> on your card at pickup and released after return. It is not charged.
        </span>
      </p>
    </div>
  );
}
