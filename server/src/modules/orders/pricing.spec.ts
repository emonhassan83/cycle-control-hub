import { allocate, checkoutLines, evaluateCoupon, orderTotals, type CouponRule } from './pricing.js';

const coupon = (over: Partial<CouponRule> = {}): CouponRule => ({
  kind: 'percent',
  value: 10,
  organizationId: null,
  appliesTo: 'all',
  minSubtotal: 0,
  maxRedemptions: null,
  redemptions: 0,
  startsAt: null,
  endsAt: null,
  active: true,
  ...over,
});

describe('allocate', () => {
  it('always sums to the total', () => {
    const parts = allocate(100, [3333, 3333, 3334]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('returns zeros for nothing to split', () => {
    expect(allocate(0, [5, 5])).toEqual([0, 0]);
  });
});

describe('evaluateCoupon', () => {
  const groups = [
    { organizationId: 'a', subtotal: 6000 },
    { organizationId: 'b', subtotal: 4000 },
  ];
  it('spreads a platform percent coupon over every order', () => {
    expect(evaluateCoupon(coupon(), groups)).toEqual({ ok: true, discounts: [600, 400] });
  });
  it('limits an organization coupon to its own order', () => {
    expect(evaluateCoupon(coupon({ organizationId: 'b' }), groups)).toEqual({ ok: true, discounts: [0, 400] });
  });
  it('caps an amount coupon at the eligible subtotal', () => {
    const r = evaluateCoupon(coupon({ kind: 'amount', value: 99_999 }), groups);
    expect(r.ok && r.discounts.reduce((a, b) => a + b, 0)).toBe(10_000);
  });
  it('enforces minimum, dates, redemptions and activity', () => {
    const now = new Date('2026-06-01');
    expect(evaluateCoupon(coupon({ minSubtotal: 20_000 }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ endsAt: new Date('2026-05-01') }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ startsAt: new Date('2026-07-01') }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ maxRedemptions: 5, redemptions: 5 }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ active: false }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ appliesTo: 'rentals' }), groups, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ organizationId: 'zzz' }), groups, now).ok).toBe(false);
  });
});

describe('orderTotals', () => {
  it('taxes the discounted subtotal and charges shipping under the free threshold', () => {
    expect(orderTotals({ subtotal: 5000, discount: 500, taxBps: 800, fulfilment: 'ship' })).toEqual({ tax: 360, shipping: 999, total: 4500 + 360 + 999 });
  });
  it('ships free at 9900 and for pickup', () => {
    expect(orderTotals({ subtotal: 9900, discount: 0, taxBps: 0, fulfilment: 'ship' }).shipping).toBe(0);
    expect(orderTotals({ subtotal: 1000, discount: 0, taxBps: 0, fulfilment: 'pickup' }).shipping).toBe(0);
  });
});

describe('checkoutLines', () => {
  const sum = (l: { unitAmount: number; quantity: number }[]) => l.reduce((s, x) => s + x.unitAmount * x.quantity, 0);
  it('sums to the order total with and without a discount', () => {
    const items = [
      { name: 'Chain', quantity: 2, unitPrice: 3333 },
      { name: 'Oil', quantity: 1, unitPrice: 1999 },
    ];
    const plain = orderTotals({ subtotal: 8665, discount: 0, taxBps: 700, fulfilment: 'ship' });
    expect(sum(checkoutLines({ items, discount: 0, tax: plain.tax, shipping: plain.shipping }))).toBe(plain.total);
    const disc = orderTotals({ subtotal: 8665, discount: 867, taxBps: 700, fulfilment: 'ship' });
    const lines = checkoutLines({ items, discount: 867, tax: disc.tax, shipping: disc.shipping });
    expect(sum(lines)).toBe(disc.total);
    expect(lines.every((l) => l.unitAmount > 0)).toBe(true);
  });
});
