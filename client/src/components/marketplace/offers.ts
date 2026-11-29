import { getSaleListings, searchRentals } from "@/lib/data/catalog";

export interface ModelOffer {
  rentFrom?: number;
  buyFrom?: number;
  listingSlug?: string;
}

/** Lowest rental day-rate and lowest sale price per model id (server-side helper). */
export async function getModelOffers(): Promise<Record<string, ModelOffer>> {
  const [rentals, listings] = await Promise.all([searchRentals(), getSaleListings()]);
  const out: Record<string, ModelOffer> = {};
  for (const { offer } of rentals) {
    const cur = (out[offer.modelId] ??= {});
    if (cur.rentFrom === undefined || offer.dailyRate < cur.rentFrom) cur.rentFrom = offer.dailyRate;
  }
  for (const { listing } of listings) {
    if (listing.status === "sold" || listing.status === "draft") continue;
    const cur = (out[listing.modelId] ??= {});
    if (cur.buyFrom === undefined || listing.price < cur.buyFrom) {
      cur.buyFrom = listing.price;
      cur.listingSlug = listing.slug;
    }
  }
  return out;
}
