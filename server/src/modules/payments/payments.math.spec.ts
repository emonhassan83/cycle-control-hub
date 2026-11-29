import { connectStatusOf } from './connect.service.js';
import { checkoutTotal, platformFee, refundableRemainder, splitPayouts, transferReversal } from './payments.math.js';

describe('platformFee', () => {
  it('rounds half up to the cent', () => {
    expect(platformFee(10_000, 1000)).toBe(1000);
    expect(platformFee(1005, 1000)).toBe(101); // 100.5 → 101
    expect(platformFee(1004, 1000)).toBe(100); // 100.4 → 100
    expect(platformFee(0, 1000)).toBe(0);
    expect(platformFee(999, 0)).toBe(0);
  });

  it('rejects non-integer cents and out-of-range rates', () => {
    expect(() => platformFee(10.5, 1000)).toThrow(RangeError);
    expect(() => platformFee(-1, 1000)).toThrow(RangeError);
    expect(() => platformFee(100, 10_001)).toThrow(RangeError);
  });
});

describe('splitPayouts', () => {
  it('uses each organization’s rate and keeps gross = fee + net', () => {
    const rates: Record<string, number> = { a: 1000, b: 750 };
    const split = splitPayouts(
      [
        { organizationId: 'a', gross: 12_345 },
        { organizationId: 'b', gross: 999 },
      ],
      (id) => rates[id]!,
    );
    expect(split).toEqual([
      { organizationId: 'a', gross: 12_345, fee: 1235, net: 11_110 },
      { organizationId: 'b', gross: 999, fee: 75, net: 924 },
    ]);
    for (const s of split) expect(s.fee + s.net).toBe(s.gross);
  });
});

describe('checkoutTotal', () => {
  const lines = [
    { unitAmount: 2500, quantity: 2 },
    { unitAmount: 1000, quantity: 1 },
  ];

  it('accepts payouts that add up to the lines', () => {
    expect(checkoutTotal(lines, [{ organizationId: 'a', gross: 4000 }, { organizationId: 'b', gross: 2000 }])).toEqual({ total: 6000 });
  });

  it('rejects mismatched, empty, duplicate or fractional input', () => {
    expect(checkoutTotal(lines, [{ organizationId: 'a', gross: 5999 }])).toHaveProperty('error');
    expect(checkoutTotal([], [{ organizationId: 'a', gross: 0 }])).toHaveProperty('error');
    expect(checkoutTotal(lines, [])).toHaveProperty('error');
    expect(checkoutTotal(lines, [{ organizationId: 'a', gross: 3000 }, { organizationId: 'a', gross: 3000 }])).toHaveProperty('error');
    expect(checkoutTotal([{ unitAmount: 10.5, quantity: 1 }], [{ organizationId: 'a', gross: 10.5 }])).toHaveProperty('error');
    expect(checkoutTotal([{ unitAmount: 100, quantity: 0 }], [{ organizationId: 'a', gross: 0 }])).toHaveProperty('error');
    expect(checkoutTotal([{ unitAmount: 0, quantity: 1 }], [{ organizationId: 'a', gross: 0 }])).toHaveProperty('error');
  });
});

describe('refundableRemainder', () => {
  it('is what is left on the payment', () => {
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 2500 })).toBe(7500);
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 10_000 })).toBe(0);
  });

  it('is capped by the organization’s share of a split payment', () => {
    // 10,000 paid: org A gross 6,000 (1,000 already refunded), org B 4,000.
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 1000, org: { gross: 6000, refunded: 1000 } })).toBe(5000);
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 1000, org: { gross: 4000, refunded: 0 } })).toBe(4000);
  });

  it('never exceeds the payment remainder or goes negative', () => {
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 9000, org: { gross: 6000, refunded: 0 } })).toBe(1000);
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 12_000 })).toBe(0);
    expect(refundableRemainder({ amount: 10_000, refundedAmount: 0, org: { gross: 6000, refunded: 7000 } })).toBe(0);
  });
});

describe('transferReversal', () => {
  it('reverses the net share proportionally', () => {
    expect(transferReversal({ gross: 10_000, net: 9000, refundedBefore: 0, refundAmount: 5000 })).toBe(4500);
  });

  it('adds up to exactly the net after refunding the whole gross in uneven steps', () => {
    const gross = 1001;
    const net = 901;
    let refunded = 0;
    let reversed = 0;
    for (const step of [333, 1, 333, 334]) {
      reversed += transferReversal({ gross, net, refundedBefore: refunded, refundAmount: step });
      refunded += step;
    }
    expect(refunded).toBe(gross);
    expect(reversed).toBe(net);
  });

  it('is zero when nothing was transferred', () => {
    expect(transferReversal({ gross: 0, net: 0, refundedBefore: 0, refundAmount: 100 })).toBe(0);
  });
});

describe('connectStatusOf', () => {
  it('maps Stripe account state to the organization status', () => {
    expect(connectStatusOf({ charges_enabled: true, payouts_enabled: true })).toBe('active');
    expect(connectStatusOf({ charges_enabled: false, payouts_enabled: false, requirements: { past_due: ['external_account'], disabled_reason: null } as never })).toBe('restricted');
    expect(connectStatusOf({ charges_enabled: true, payouts_enabled: false, requirements: { past_due: [], disabled_reason: null } as never })).toBe('pending');
  });
});
