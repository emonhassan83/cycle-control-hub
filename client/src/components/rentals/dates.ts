/** Date helpers shared by the rental pages. */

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

/** Billable rental days: nights between pickup and return (return day exclusive). */
export const rentalDays = (start: string, end: string) => Math.max(0, eachDay(start, end).length - 1);

export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  parseIso(iso).toLocaleDateString("en-US", opts);
