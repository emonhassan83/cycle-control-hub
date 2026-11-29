/**
 * Data access for public catalog pages. Phase 1 reads mocks; Phase 3 swaps the
 * bodies for API calls while keeping these signatures.
 */
import {
  branches,
  experiences,
  insuranceOptions,
  motorcycles,
  organizations,
  rentalAddOns,
  rentalOffers,
} from "@/lib/mock/catalog";
import { brands, categories, makes, plans, products, reviews, saleListings, serviceOfferings } from "@/lib/mock/shop";
import { fitsVehicle, slugify } from "@/lib/utils";
import type { MotorcycleCategory, ProductGroup, VehicleSelection } from "@/types";

/* motorcycles */
export const getMotorcycles = async () => motorcycles;
export const getMotorcycle = async (id: string) => motorcycles.find((m) => m.id === id) ?? null;
export const getMotorcycleBySlug = async (slug: string) => motorcycles.find((m) => m.slug === slug) ?? null;
export const getMakes = async () => makes;

/** Resolves /parts/fits/[make]/[model]/[year] slugs back to a vehicle. */
export async function resolveVehicle(makeSlug: string, modelSlug: string, year: string): Promise<VehicleSelection | null> {
  const make = makes.find((m) => m.slug === makeSlug);
  const model = make?.models.find((m) => slugify(m.name) === modelSlug);
  const y = Number(year);
  if (!make || !model || !model.years.includes(y)) return null;
  return { make: make.name, model: model.name, year: y };
}

/* locations & experiences */
export const getBranches = async () => branches;
export const getBranchBySlug = async (slug: string) => branches.find((b) => b.slug === slug) ?? null;
export const getBranch = async (id: string) => branches.find((b) => b.id === id) ?? null;
export const getOrganizations = async () => organizations;
export const getExperiences = async () => experiences;
export const getExperienceBySlug = async (slug: string) => experiences.find((e) => e.slug === slug) ?? null;

/* rentals */
export interface RentalSearch {
  location?: string;
  category?: MotorcycleCategory;
}

export async function searchRentals({ location, category }: RentalSearch = {}) {
  const branch = location ? branches.find((b) => b.slug === location) : undefined;
  return rentalOffers
    .filter((o) => !branch || o.branchId === branch.id)
    .map((o) => ({
      offer: o,
      model: motorcycles.find((m) => m.id === o.modelId)!,
      branch: branches.find((b) => b.id === o.branchId)!,
    }))
    .filter((r) => !category || r.model.category === category);
}

export async function getRentalOfferById(id: string | undefined) {
  const offer = id ? rentalOffers.find((o) => o.id === id) : undefined;
  if (!offer) return null;
  return {
    offer,
    model: motorcycles.find((m) => m.id === offer.modelId)!,
    branch: branches.find((b) => b.id === offer.branchId)!,
  };
}

export const getRentalOffersForModel = async (modelId: string) =>
  rentalOffers
    .filter((o) => o.modelId === modelId)
    .map((o) => ({ offer: o, branch: branches.find((b) => b.id === o.branchId)! }));
export const getInsuranceOptions = async () => insuranceOptions;
export const getRentalAddOns = async () => rentalAddOns;

/* marketplace */
export const getSaleListings = async () =>
  saleListings.map((l) => ({
    listing: l,
    model: motorcycles.find((m) => m.id === l.modelId)!,
    branch: branches.find((b) => b.id === l.branchId)!,
  }));

export async function getSaleListingBySlug(slug: string) {
  const listing = saleListings.find((l) => l.slug === slug);
  if (!listing) return null;
  return {
    listing,
    model: motorcycles.find((m) => m.id === listing.modelId)!,
    branch: branches.find((b) => b.id === listing.branchId)!,
  };
}

/* parts & gear */
export const getCategories = async (group?: ProductGroup) => categories.filter((c) => !group || c.group === group);
export const getCategoryBySlug = async (slug: string) => categories.find((c) => c.slug === slug) ?? null;
export const getBrands = async () => brands;
export const getBrandBySlug = async (slug: string) => brands.find((b) => b.slug === slug) ?? null;
export const getProducts = async () => products;
export const getProductBySlug = async (slug: string) => products.find((p) => p.slug === slug) ?? null;
export const getProductsForVehicle = async (v: VehicleSelection) => products.filter((p) => fitsVehicle(p.fitment, v));
export const getDeals = async () => products.filter((p) => p.compareAtPrice);

/* engagement & billing */
export const getReviews = async (targetId: string) => reviews.filter((r) => r.targetId === targetId);
export const getPlans = async (audience: "customer" | "business") => plans.filter((p) => p.audience === audience);
export const getServiceOfferings = async () => serviceOfferings;
