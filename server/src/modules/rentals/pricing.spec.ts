import { addDays, ageOn, dayMultiplierMilli, divRoundHalfUp, eachDay, nightsBetween, parseDay, priceRental, settleReturn, type PricingRate } from './pricing.js';

const rate: PricingRate = { dailyRate: 10_000, weeklyRate: 60_000, deposit: 50_000, mileageLimitPerDay: 250, overagePerMile: 35 };
const basic = { code: 'basic', name: 'Basic cover', pricePerDay: 1_500 };
const gps = { code: 'gps', name: 'GPS', pricePerDay: 999 };

const quote = (start: string, end: string, extra: Partial<Parameters<typeof priceRental>[0]> = {}) =>
  priceRental({ rate, start, end, insurance: null, addOns: [], taxRateBps: 0, ...extra });

describe('calendar helpers', () => {
  it('counts nights with an exclusive end', () => {
    expect(nightsBetween('2026-12-01', '2026-12-02')).toBe(1);
    expect(nightsBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('rejects impossible days', () => {
    expect(() => parseDay('2026-02-30')).toThrow(RangeError);
    expect(() => parseDay('2026-2-03')).toThrow(RangeError);
  });

  it('computes age on the birthday', () => {
    const dob = new Date('2005-12-02T00:00:00Z');
    expect(ageOn(dob, new Date('2026-12-01T00:00:00Z'))).toBe(20);
    expect(ageOn(dob, new Date('2026-12-02T00:00:00Z'))).toBe(21);
  });

  it('rounds halves up', () => {
    expect(divRoundHalfUp(5, 2)).toBe(3);
    expect(divRoundHalfUp(4, 3)).toBe(1);
    expect(divRoundHalfUp(0, 7)).toBe(0);
  });
});

describe('priceRental', () => {
  it('charges daily rate for short rentals', () => {
    const q = quote('2026-12-01', '2026-12-04');
    expect(q.days).toBe(3);
    expect(q.rentalSubtotal).toBe(30_000);
    expect(q.total).toBe(30_000);
    expect(q.mileageLimit).toBe(750);
    expect(q.deposit).toBe(50_000);
  });

  it('caps the remaining days at the weekly rate', () => {
    expect(quote('2026-12-01', '2026-12-07').rentalSubtotal).toBe(60_000); // 6 × 100 = 600 → capped at 600
    expect(quote('2026-12-01', '2026-12-08').rentalSubtotal).toBe(60_000); // one full week
    expect(quote('2026-12-01', '2026-12-14').rentalSubtotal).toBe(120_000); // week + 6 days capped
    expect(quote('2026-12-01', '2026-12-10').rentalSubtotal).toBe(80_000); // week + 2 days
  });

  it('enforces 1-30 days', () => {
    expect(() => quote('2026-12-01', '2026-12-01')).toThrow(RangeError);
    expect(() => quote('2026-12-01', '2027-01-01')).toThrow(RangeError);
    expect(quote('2026-12-01', '2026-12-31').days).toBe(30);
  });

  it('prices insurance, add-ons and tax per line', () => {
    const q = quote('2026-12-01', '2026-12-04', { insurance: basic, addOns: [gps], taxRateBps: 825 });
    expect(q.insuranceTotal).toBe(4_500);
    expect(q.addOnsTotal).toBe(2_997);
    // 8.25% of 37,497 = 3,093.5025 → 3,094
    expect(q.tax).toBe(3_094);
    expect(q.total).toBe(30_000 + 4_500 + 2_997 + 3_094);
    expect(q.lines.reduce((s, l) => s + l.amount, 0)).toBe(q.total);
  });

  it('applies seasonal multipliers per day, including windows that wrap the year', () => {
    const seasonal = [{ from: '12-31', to: '01-01', multiplier: 1.5 }];
    expect(dayMultiplierMilli('2026-12-31', seasonal)).toBe(1500);
    expect(dayMultiplierMilli('2027-01-02', seasonal)).toBe(1000);
    // 3 days: 100 + 150 + 150
    expect(priceRental({ rate: { ...rate, seasonal }, start: '2026-12-30', end: '2027-01-02', insurance: null, addOns: [], taxRateBps: 0 }).rentalSubtotal).toBe(40_000);
  });

  it('spreads the weekly rate across days for partial seasonal weeks', () => {
    const seasonal = [{ from: '06-01', to: '08-31', multiplier: 1.2 }];
    // 2026-05-29 .. 06-05: 3 off-peak + 4 peak days → 600 × (3 + 4.8) / 7 = 668.571… → 668.57
    const q = priceRental({ rate: { ...rate, seasonal }, start: '2026-05-29', end: '2026-06-05', insurance: null, addOns: [], taxRateBps: 0 });
    expect(q.rentalSubtotal).toBe(66_857);
  });

  it('uses the highest multiplier when windows overlap and ignores malformed ones', () => {
    const seasonal = [
      { from: '07-01', to: '07-31', multiplier: 1.1 },
      { from: '07-04', to: '07-04', multiplier: 1.4 },
      { from: '7-1', to: '07-31', multiplier: 3 },
    ];
    expect(dayMultiplierMilli('2026-07-04', seasonal)).toBe(1400);
    expect(dayMultiplierMilli('2026-07-05', seasonal)).toBe(1100);
  });
});

describe('settleReturn', () => {
  it('charges overage and damage up to the deposit', () => {
    expect(settleReturn({ milesDriven: 800, mileageLimit: 750, overagePerMile: 35, damageCharge: 0, deposit: 50_000 })).toEqual({
      extraMiles: 50,
      overageCharge: 1_750,
      owed: 1_750,
      charge: 1_750,
    });
    expect(settleReturn({ milesDriven: 100, mileageLimit: 750, overagePerMile: 35, damageCharge: 80_000, deposit: 50_000 }).charge).toBe(50_000);
    expect(settleReturn({ milesDriven: 100, mileageLimit: 750, overagePerMile: 35, damageCharge: 0, deposit: 50_000 }).charge).toBe(0);
  });
});
