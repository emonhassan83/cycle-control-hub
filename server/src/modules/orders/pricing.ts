/**
 * Pure order math (integer cents): coupon evaluation, discount allocation, tax/shipping,
 * and the Stripe line items for one order. No I/O, so it is unit-tested directly.
 */

export const FREE_SHIPPING_MIN = 9900;
export const FLAT_SHIPPING = 999;

/** Splits `total` across `weights` proportionally; the parts always sum to `total` (largest remainder). */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (left <= 0) break;
    parts[i]! += 1;
    left -= 1;
  }
  return parts;
}

export interface CouponRule {
  kind: 'percent' | 'amount';
  /** Percent: whole percent (10 = 10%). Amount: cents. */
  value: number;
  organizationId: string | null;
  appliesTo: string;
  minSubtotal: number;
  maxRedemptions: number | null;
  redemptions: number;
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
}

export interface PricedGroup {
  organizationId: string;
  subtotal: number;
}

export type CouponResult = { ok: true; discounts: number[] } | { ok: false; reason: string };

/** Discount per group (aligned with `groups`). A platform coupon spreads across every group, an organization coupon only touches its own. */
export function evaluateCoupon(coupon: CouponRule, groups: PricedGroup[], now = new Date()): CouponResult {
  if (!coupon.active) return { ok: false, reason: 'This coupon is not active' };
  if (coupon.startsAt && coupon.startsAt > now) return { ok: false, reason: 'This coupon is not valid yet' };
  if (coupon.endsAt && coupon.endsAt < now) return { ok: false, reason: 'This coupon has expired' };
  if (coupon.maxRedemptions !== null && coupon.redemptions >= coupon.maxRedemptions) return { ok: false, reason: 'This coupon has been fully redeemed' };
  if (coupon.appliesTo !== 'all' && coupon.appliesTo !== 'products') return { ok: false, reason: 'This coupon does not apply to products' };

  const eligible = groups.map((g) => (coupon.organizationId === null || g.organizationId === coupon.organizationId ? g.subtotal : 0));
  const base = eligible.reduce((a, b) => a + b, 0);
  if (base === 0) return { ok: false, reason: 'This coupon does not apply to the items in your cart' };
  if (base < coupon.minSubtotal) return { ok: false, reason: 'Your cart is below the minimum for this coupon' };

  const total = coupon.kind === 'percent' ? Math.floor((base * Math.min(coupon.value, 100)) / 100) : Math.min(coupon.value, base);
  return { ok: true, discounts: allocate(total, eligible) };
}

export function orderTotals(input: { subtotal: number; discount: number; taxBps: number; fulfilment: 'ship' | 'pickup' }) {
  const taxable = Math.max(0, input.subtotal - input.discount);
  const tax = Math.round((taxable * input.taxBps) / 10_000);
  const shipping = input.fulfilment === 'pickup' || input.subtotal >= FREE_SHIPPING_MIN ? 0 : FLAT_SHIPPING;
  return { tax, shipping, total: taxable + tax + shipping };
}

export interface CheckoutLine {
  name: string;
  unitAmount: number;
  quantity: number;
}

/**
 * Stripe line amounts cannot be negative, so a discount is folded into the item lines:
 * with a discount each item becomes one line (quantity 1, "name x n") carrying its share.
 * Lines always sum to the order total.
 */
export function checkoutLines(order: { items: { name: string; quantity: number; unitPrice: number }[]; discount: number; tax: number; shipping: number }): CheckoutLine[] {
  const lines: CheckoutLine[] = [];
  if (order.discount > 0) {
    const totals = order.items.map((i) => i.quantity * i.unitPrice);
    const shares = allocate(order.discount, totals);
    order.items.forEach((i, idx) => {
      const amount = totals[idx]! - shares[idx]!;
      if (amount > 0) lines.push({ name: i.quantity > 1 ? `${i.name} x ${i.quantity}` : i.name, unitAmount: amount, quantity: 1 });
    });
  } else {
    for (const i of order.items) lines.push({ name: i.name, unitAmount: i.unitPrice, quantity: i.quantity });
  }
  if (order.tax > 0) lines.push({ name: 'Tax', unitAmount: order.tax, quantity: 1 });
  if (order.shipping > 0) lines.push({ name: 'Shipping', unitAmount: order.shipping, quantity: 1 });
  return lines;
}
