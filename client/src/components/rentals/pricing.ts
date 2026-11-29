import type { InsuranceOption, InsuranceTier, RentalAddOn, RentalOffer } from "@/types";

export interface QuoteLine {
  label: string;
  detail?: string;
  amount: number;
}

export interface Quote {
  days: number;
  lines: QuoteLine[];
  total: number;
  deposit: number;
}

/** Weekly rate applies to each full 7 days; remaining days use the daily rate. */
export function buildQuote(args: {
  offer: RentalOffer;
  days: number;
  insurance: InsuranceTier;
  addOnIds: string[];
  insuranceOptions: InsuranceOption[];
  addOns: RentalAddOn[];
}): Quote {
  const { offer, days, insurance, addOnIds, insuranceOptions, addOns } = args;
  const lines: QuoteLine[] = [];
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  if (weeks > 0) lines.push({ label: `Weekly rate × ${weeks}`, detail: `$${offer.weeklyRate} / week`, amount: weeks * offer.weeklyRate });
  if (rest > 0 || days === 0) lines.push({ label: `Daily rate × ${rest}`, detail: `$${offer.dailyRate} / day`, amount: rest * offer.dailyRate });
  const ins = insuranceOptions.find((i) => i.tier === insurance);
  if (ins) lines.push({ label: ins.name, detail: `$${ins.pricePerDay} × ${days} days`, amount: ins.pricePerDay * days });
  for (const id of addOnIds) {
    const a = addOns.find((x) => x.id === id);
    if (a) lines.push({ label: a.name, detail: `$${a.pricePerDay} × ${days} days`, amount: a.pricePerDay * days });
  }
  return { days, lines, total: lines.reduce((s, l) => s + l.amount, 0), deposit: offer.deposit };
}
