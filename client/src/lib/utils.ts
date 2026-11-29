import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Fitment, Product, VehicleSelection } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Formats USD. Whole-dollar amounts drop the cents unless `cents` is forced. */
export function formatPrice(amount: number, opts: { cents?: boolean } = {}) {
  if (opts.cents || !Number.isInteger(amount)) return usd.format(amount);
  return usdWhole.format(amount);
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatDate(
  iso: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" },
) {
  return new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-US", opts);
}

export function daysBetween(startIso: string, endIso: string) {
  const ms = new Date(`${endIso}T12:00:00`).getTime() - new Date(`${startIso}T12:00:00`).getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function fitsVehicle(fitment: Product["fitment"], v: VehicleSelection | null | undefined): boolean {
  if (!v) return false;
  if (fitment === "universal") return true;
  return fitment.some(
    (f: Fitment) => f.make === v.make && f.model === v.model && v.year >= f.yearFrom && v.year <= f.yearTo,
  );
}

export function vehicleLabel(v: VehicleSelection) {
  return `${v.year} ${v.make} ${v.model}`;
}

export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** URL for the fitment landing page of a vehicle. */
export function vehicleHref(v: VehicleSelection) {
  return `/parts/fits/${slugify(v.make)}/${slugify(v.model)}/${v.year}`;
}

export function titleCase(s: string) {
  return s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
