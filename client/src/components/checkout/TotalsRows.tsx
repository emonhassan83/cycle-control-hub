import { formatPrice } from "@/lib/utils";
import { TAX_RATE, type Totals } from "./pricing";

export function TotalsRows({ t, pickup }: { t: Totals; pickup?: boolean }) {
  const row = "flex items-center justify-between gap-4 text-sm";
  return (
    <dl className="space-y-2.5">
      <div className={row}>
        <dt className="text-muted">Subtotal</dt>
        <dd className="tabular font-semibold">{formatPrice(t.subtotal, { cents: true })}</dd>
      </div>
      {t.discount > 0 && (
        <div className={row}>
          <dt className="text-trail">Promo RIDE10</dt>
          <dd className="tabular font-semibold text-trail">-{formatPrice(t.discount, { cents: true })}</dd>
        </div>
      )}
      <div className={row}>
        <dt className="text-muted">Shipping{pickup ? " (pickup)" : ""}</dt>
        <dd className="tabular font-semibold">{t.shipping === 0 ? "Free" : formatPrice(t.shipping, { cents: true })}</dd>
      </div>
      <div className={row}>
        <dt className="text-muted">Estimated tax ({(TAX_RATE * 100).toFixed(2)}%)</dt>
        <dd className="tabular font-semibold">{formatPrice(t.tax, { cents: true })}</dd>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-line pt-3 text-base">
        <dt className="font-bold">Total</dt>
        <dd className="tabular text-xl font-bold">{formatPrice(t.total, { cents: true })}</dd>
      </div>
    </dl>
  );
}
