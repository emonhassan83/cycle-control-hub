/** Date + mock-availability helpers shared by the rental pages (mock only). */

const pad = (n: number) => String(n).padStart(2, "0");

export const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (iso: string) => new Date(`${iso}T12:00:00`);

export function addDays(iso: string, n: number) {
  const d = parseIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** Every day from start to end, inclusive. */
export function eachDay(start: string, end: string) {
  const out: string[] = [];
  if (!ISO_RE.test(start) || !ISO_RE.test(end) || end < start) return out;
  for (let d = start; d <= end && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Billable rental days, counting pickup day and return day. */
export const rentalDays = (start: string, end: string) => eachDay(start, end).length;

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
}

/** Deterministic mock "already booked" days for an offer. */
export function isBooked(offerId: string, iso: string, unitsAvailable = 2) {
  return hash(`${offerId}:${iso}`) < (unitsAvailable === 0 ? 70 : 13);
}

export const rangeHasBooked = (offerId: string, start: string, end: string, units = 2) =>
  eachDay(start, end).some((d) => isBooked(offerId, d, units));

export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  parseIso(iso).toLocaleDateString("en-US", opts);
