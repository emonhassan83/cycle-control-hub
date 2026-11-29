import "server-only";
/**
 * Data access for public catalog pages, backed by the CycleHub API (public, cached reads).
 */
import { api, apiAll, apiOrNull, apiPage } from "@/lib/api/client";
import {
  dollars,

  toBranch,
  toBrand,
  toCategory,
  toExperience,
  toListing,
  toModel,
  toOffer,
  toPlan,
  toProduct,
  toReview,
  toServiceOffering,
} from "@/lib/api/mappers";
import { slugify } from "@/lib/utils";
import type {
  Branch,
  InsuranceOption,
  Make,
  MotorcycleCategory,
  MotorcycleModel,
  Product,
  ProductGroup,
  RentalAddOn,
  RentalOffer,
  Review,
  VehicleSelection,
} from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;
const pub = { auth: false as const, revalidate: 60 };

/* motorcycles */
export async function getMotorcycles(): Promise<MotorcycleModel[]> {
  return (await apiAll<Raw>("/catalog/models", pub, 1000)).map(toModel);
}
export async function getMotorcycleBySlug(slug: string) {
  const m = await apiOrNull<Raw>(`/catalog/models/${encodeURIComponent(slug)}`, pub);
  return m ? toModel(m) : null;
}
export async function getMotorcycle(id: string) {
  return (await getMotorcycles()).find((m) => m.id === id) ?? null;
}
export const getMakes = (): Promise<Make[]> => api<Make[]>("/catalog/makes", pub);

/** Resolves /parts/fits/[make]/[model]/[year] slugs back to a vehicle. */
export async function resolveVehicle(makeSlug: string, modelSlug: string, year: string): Promise<VehicleSelection | null> {
  const makes = await getMakes();
  const make = makes.find((m) => m.slug === makeSlug);
  const model = make?.models.find((m) => slugify(m.name) === modelSlug);
  const y = Number(year);
  if (!make || !model || !model.years.includes(y)) return null;
  return { make: make.name, model: model.name, year: y };
}

/* locations & experiences */
export async function getBranches(): Promise<Branch[]> {
  return (await api<Raw[]>("/branches", pub)).map(toBranch);
}
export async function getBranchBySlug(slug: string) {
  return (await getBranches()).find((b) => b.slug === slug) ?? null;
}
export async function getBranch(id: string) {
  return (await getBranches()).find((b) => b.id === id) ?? null;
}
export async function getExperiences() {
  return (await apiAll<Raw>("/catalog/experiences", pub)).map(toExperience);
}
export async function getExperienceBySlug(slug: string) {
  const e = await apiOrNull<Raw>(`/catalog/experiences/${encodeURIComponent(slug)}`, pub);
  return e ? toExperience(e) : null;
}

/* rentals */
export interface RentalSearch {
  location?: string;
  category?: MotorcycleCategory;
  make?: string;
  start?: string;
  end?: string;
}

export interface RentalRow {
  offer: RentalOffer;
  model: MotorcycleModel;
  branch: Branch;
}

export async function searchRentals({ location, category, make, start, end }: RentalSearch = {}): Promise<RentalRow[]> {
  const rows = await api<Raw[]>("/rentals/search", { ...pub, query: { location, category, make, start, end } });
  return rows.map((r) => ({ offer: toOffer(r.offer), model: toModel(r.model), branch: toBranch(r.branch) }));
}

export interface RentalOfferDetail extends RentalRow {
  insuranceOptions: InsuranceOption[];
  addOns: RentalAddOn[];
  pickupTimes: string[];
  organizationName: string;
}

const toInsurance = (i: Raw): InsuranceOption => ({
  tier: i.tier ?? i.code,
  name: i.name,
  pricePerDay: dollars(i.pricePerDay),
  deductible: dollars(i.deductible),
  coverage: i.coverage ?? [],
});
const toAddOn = (a: Raw): RentalAddOn => ({ id: a.code, name: a.name, description: a.description ?? "", pricePerDay: dollars(a.pricePerDay) });

export async function getRentalOfferById(id: string | undefined): Promise<RentalOfferDetail | null> {
  if (!id || !/^[a-f0-9]{24}$/i.test(id)) return null;
  const r = await apiOrNull<Raw>(`/rentals/offers/${id}`, pub);
  if (!r) return null;
  return {
    offer: toOffer(r.offer),
    model: toModel(r.model),
    branch: toBranch(r.branch),
    insuranceOptions: (r.insurance ?? []).map(toInsurance),
    addOns: (r.addOns ?? []).map(toAddOn),
    pickupTimes: r.branch?.rentalRules?.pickupTimes ?? ["09:00"],
    organizationName: r.organization?.name ?? "",
  };
}

export async function getRentalOffersForModel(modelId: string) {
  return (await searchRentals()).filter((r) => r.model.id === modelId).map((r) => ({ offer: r.offer, branch: r.branch }));
}

/** Insurance tiers and add-ons are per organization; this returns the first available set (portal views). */
async function anyOfferDetail() {
  const first = (await searchRentals())[0];
  return first ? getRentalOfferById(first.offer.id) : null;
}
export const getInsuranceOptions = async () => (await anyOfferDetail())?.insuranceOptions ?? [];
export const getRentalAddOns = async () => (await anyOfferDetail())?.addOns ?? [];

/* marketplace */
export interface ListingSearch {
  condition?: string;
  category?: string;
  make?: string;
  /** dollars */
  maxPrice?: number;
  maxMileage?: number;
}

const toListingRow = (l: Raw) => ({
  listing: toListing(l),
  model: toModel(l.model ?? {}),
  branch: toBranch(l.branch ?? {}),
});

export async function getSaleListings(f: ListingSearch = {}) {
  const rows = await apiAll<Raw>(
    "/listings",
    { ...pub, query: { condition: f.condition === "new" ? "new" : undefined, category: f.category, make: f.make, maxPrice: f.maxPrice ? Math.round(f.maxPrice * 100) : undefined, maxMileage: f.maxMileage } },
    500,
  );
  return rows.map(toListingRow);
}

export async function getSaleListingBySlug(slug: string) {
  const l = await apiOrNull<Raw>(`/listings/${encodeURIComponent(slug)}`, pub);
  return l ? toListingRow(l) : null;
}

/* parts & gear */
/** Fitment makes come back as slugs; the UI compares on display names. */
async function mapProducts(rows: Raw[]): Promise<Product[]> {
  const makes = await getMakes();
  const names = new Map(makes.map((m) => [m.slug, m.name]));
  return rows.map((r) => {
    const p = toProduct(r);
    if (p.fitment !== "universal") p.fitment = p.fitment.map((f, i) => ({ ...f, make: names.get(r.fitment[i]?.makeSlug) ?? f.make }));
    return p;
  });
}

export async function getCategories(group?: ProductGroup) {
  return (await api<Raw[]>("/catalog/categories", { ...pub, query: { group } })).map(toCategory);
}
export async function getCategoryBySlug(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}
export async function getBrands() {
  return (await api<Raw[]>("/catalog/brands", pub)).map(toBrand);
}
export async function getBrandBySlug(slug: string) {
  return (await getBrands()).find((b) => b.slug === slug) ?? null;
}
export async function getProducts(): Promise<Product[]> {
  return mapProducts(await apiAll<Raw>("/products", pub, 1000));
}
export async function getProductBySlug(slug: string) {
  const p = await apiOrNull<Raw>(`/products/${encodeURIComponent(slug)}`, pub);
  return p ? (await mapProducts([p]))[0] : null;
}
export async function getProductsForVehicle(v: VehicleSelection): Promise<Product[]> {
  const rows = await apiAll<Raw>("/products", { ...pub, query: { make: v.make, model: v.model, year: v.year, fitsOnly: true } }, 1000);
  return mapProducts(rows);
}
export async function getDeals() {
  return (await getProducts()).filter((p) => p.compareAtPrice);
}

/* engagement & billing */
export interface ReviewSummaryData {
  average: number;
  count: number;
  distribution: Record<string, number>;
}

export async function getReviews(targetId: string, targetType: "product" | "model" | "branch" | "experience" = "product"): Promise<Review[]> {
  const { data } = await apiPage<Raw>("/reviews", { ...pub, query: { targetType, targetId, limit: 50, order: "newest" } });
  return data.map(toReview);
}

export async function getReviewSummary(targetId: string, targetType: "product" | "model" | "branch" | "experience" = "product"): Promise<ReviewSummaryData> {
  const s = await apiOrNull<ReviewSummaryData>("/reviews/summary", { ...pub, query: { targetType, targetId } });
  return s ?? { average: 0, count: 0, distribution: {} };
}

export async function getPlans(audience: "customer" | "business") {
  return (await api<Raw[]>("/plans", { ...pub, query: { audience } })).map(toPlan);
}
export async function getServiceOfferings() {
  return (await api<Raw[]>("/services", pub)).map(toServiceOffering);
}

