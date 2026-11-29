/**
 * Pure rental pricing and calendar helpers (no I/O). All money is integer USD cents.
 *
 * Rental days are UTC calendar days `YYYY-MM-DD`; a booking covers `start` (inclusive) to
 * `end` (exclusive), so the number of billable days equals the number of nights.
 */

export const MAX_RENTAL_DAYS = 30;
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/* ------------------------------------------------------------- calendar */

/** UTC midnight of a `YYYY-MM-DD` day. Throws on malformed or impossible dates. */
export function parseDay(day: string): Date {
  if (!DAY_RE.test(day)) throw new RangeError(`Invalid day "${day}"`);
  const d = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day) throw new RangeError(`Invalid day "${day}"`);
  return d;
}

export const formatDay = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (day: string, n: number) => formatDay(new Date(parseDay(day).getTime() + n * DAY_MS));

/** Nights between two days (negative when `end` is before `start`). */
export const nightsBetween = (start: string, end: string) => Math.round((parseDay(end).getTime() - parseDay(start).getTime()) / DAY_MS);

/** Every day from `start` (inclusive) to `end` (exclusive). */
export function eachDay(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Whole years of age on a given date (birthday counted on the day itself). */
export function ageOn(dateOfBirth: Date, on: Date): number {
  let age = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (on.getUTCMonth() === dateOfBirth.getUTCMonth() && on.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

/* -------------------------------------------------------------- pricing */

export interface SeasonalWindow {
  /** `MM-DD`, inclusive. A window may wrap the new year (`12-20` → `01-05`). */
  from?: string | null;
  to?: string | null;
  multiplier?: number | null;
}

export interface PricingRate {
  dailyRate: number;
  weeklyRate: number;
  deposit: number;
  mileageLimitPerDay: number;
  overagePerMile: number;
  seasonal?: SeasonalWindow[] | null;
}

export interface PricedExtra {
  code: string;
  name: string;
  pricePerDay: number;
}

export interface QuoteLine {
  code: string;
  label: string;
  detail: string;
  amount: number;
}

export interface Quote {
  start: string;
  end: string;
  days: number;
  lines: QuoteLine[];
  rentalSubtotal: number;
  insuranceTotal: number;
  addOnsTotal: number;
  tax: number;
  total: number;
  deposit: number;
  mileageLimit: number;
  overagePerMile: number;
}

const MMDD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Multiplier for one day, as an integer in thousandths (1.2 → 1200) so sums stay exact.
 * When several windows cover the day the highest multiplier wins, so the result does not
 * depend on the order the windows were saved in. Malformed windows are ignored.
 */
export function dayMultiplierMilli(day: string, seasonal: SeasonalWindow[] | null | undefined): number {
  const mmdd = day.slice(5);
  let best = 1000;
  let matched = false;
  for (const w of seasonal ?? []) {
    if (!w.from || !w.to || !MMDD_RE.test(w.from) || !MMDD_RE.test(w.to)) continue;
    const m = Math.round((w.multiplier ?? 0) * 1000);
    if (m <= 0) continue;
    const covers = w.from <= w.to ? mmdd >= w.from && mmdd <= w.to : mmdd >= w.from || mmdd <= w.to;
    if (!covers) continue;
    best = matched ? Math.max(best, m) : m;
    matched = true;
  }
  return best;
}

/** `round(numerator / denominator)` with halves rounded up, exact for non-negative integers. */
export function divRoundHalfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/**
 * Price a rental.
 *
 * - Days are split into full weeks (from the start) charged at `weeklyRate`, and the remaining
 *   days charged at `dailyRate`, but never more than one more week (`min(rest × daily, weekly)`).
 * - Seasonal multipliers apply per day: each day carries an equal share of its block's price
 *   (weekly block: weeklyRate / 7; remainder block: blockPrice / rest) multiplied by that day's
 *   multiplier. A week that is half in peak season therefore costs half-way between the two.
 * - Insurance and add-ons are `pricePerDay × days`; tax is `taxRateBps` of rental + insurance + add-ons.
 * - Rounding (half up) happens once per line, never per day.
 */
export function priceRental(input: {
  rate: PricingRate;
  start: string;
  end: string;
  insurance: PricedExtra | null;
  addOns: PricedExtra[];
  taxRateBps: number;
}): Quote {
  const { rate, start, end, insurance, addOns, taxRateBps } = input;
  const days = nightsBetween(start, end);
  if (days < 1 || days > MAX_RENTAL_DAYS) throw new RangeError(`Rental length must be 1-${MAX_RENTAL_DAYS} days`);

  const dayList = eachDay(start, end);
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  const lines: QuoteLine[] = [];

  let rentalSubtotal = 0;
  if (weeks > 0) {
    const milli = dayList.slice(0, weeks * 7).reduce((s, d) => s + dayMultiplierMilli(d, rate.seasonal), 0);
    const amount = divRoundHalfUp(rate.weeklyRate * milli, 7 * 1000);
    rentalSubtotal += amount;
    lines.push({ code: 'weekly', label: `Weekly rate × ${weeks}`, detail: `${usd(rate.weeklyRate)} / week${seasonalNote(milli, weeks * 7)}`, amount });
  }
  if (rest > 0) {
    const block = Math.min(rest * rate.dailyRate, rate.weeklyRate);
    const milli = dayList.slice(weeks * 7).reduce((s, d) => s + dayMultiplierMilli(d, rate.seasonal), 0);
    const amount = divRoundHalfUp(block * milli, rest * 1000);
    rentalSubtotal += amount;
    const capped = block < rest * rate.dailyRate;
    lines.push({
      code: 'daily',
      label: `Daily rate × ${rest}`,
      detail: `${capped ? `capped at the weekly rate ${usd(rate.weeklyRate)}` : `${usd(rate.dailyRate)} / day`}${seasonalNote(milli, rest)}`,
      amount,
    });
  }

  let insuranceTotal = 0;
  if (insurance) {
    insuranceTotal = insurance.pricePerDay * days;
    lines.push({ code: `insurance:${insurance.code}`, label: insurance.name, detail: `${usd(insurance.pricePerDay)} × ${days} days`, amount: insuranceTotal });
  }

  let addOnsTotal = 0;
  for (const a of addOns) {
    const amount = a.pricePerDay * days;
    addOnsTotal += amount;
    lines.push({ code: `addon:${a.code}`, label: a.name, detail: `${usd(a.pricePerDay)} × ${days} days`, amount });
  }

  const taxable = rentalSubtotal + insuranceTotal + addOnsTotal;
  const tax = divRoundHalfUp(taxable * taxRateBps, 10_000);
  if (tax > 0) lines.push({ code: 'tax', label: 'Tax', detail: `${(taxRateBps / 100).toFixed(2)}%`, amount: tax });

  return {
    start,
    end,
    days,
    lines,
    rentalSubtotal,
    insuranceTotal,
    addOnsTotal,
    tax,
    total: taxable + tax,
    deposit: rate.deposit,
    mileageLimit: rate.mileageLimitPerDay * days,
    overagePerMile: rate.overagePerMile,
  };
}

function seasonalNote(milliSum: number, dayCount: number) {
  if (milliSum === dayCount * 1000) return '';
  return ` · seasonal ×${(milliSum / dayCount / 1000).toFixed(2)} avg`;
}

/** Overage and damage owed at return, capped at the deposit held. */
export function settleReturn(input: { milesDriven: number; mileageLimit: number; overagePerMile: number; damageCharge: number; deposit: number }) {
  const extraMiles = Math.max(0, input.milesDriven - input.mileageLimit);
  const overageCharge = extraMiles * input.overagePerMile;
  const owed = overageCharge + input.damageCharge;
  return { extraMiles, overageCharge, owed, charge: Math.min(owed, input.deposit) };
}
