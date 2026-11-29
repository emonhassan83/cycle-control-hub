import { formatPrice } from "@/lib/utils";

/** Server-priced cart totals. Shipping and tax are computed by the API when the order is placed. */
export function TotalsRows({ subtotal, discount = 0, couponCode, pickup }: { subtotal: number; discount?: number; couponCode?: string; pickup?: boolean }) {
  const row = "flex items-center justify-between gap-4 text-sm";
  const shipping = pickup || subtotal >= 99 ? "Free" : formatPrice(9.99, { cents: true });
  return (
    <dl className="space-y-2.5">
      <div className={row}>
        <dt className="text-muted">Subtotal</dt>
        <dd className="tabular font-semibold">{formatPrice(subtotal, { cents: true })}</dd>
      </div>
      {discount > 0 && (
        <div className={row}>
          <dt className="text-trail">Coupon {couponCode}</dt>
          <dd className="tabular font-semibold text-trail">-{formatPrice(discount, { cents: true })}</dd>
        </div>
      )}
      <div className={row}>
        <dt className="text-muted">Shipping{pickup ? " (pickup)" : ""}</dt>
        <dd className="tabular font-semibold">{shipping}</dd>
      </div>
      <div className={row}>
        <dt className="text-muted">Tax</dt>
        <dd className="text-muted">Calculated at payment</dd>
      </div>
    </dl>
  );
}
