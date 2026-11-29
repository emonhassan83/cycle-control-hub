import type { Metadata } from "next";
import { WishlistView, type WishItem } from "@/components/account/WishlistView";
import { PageHeader } from "@/components/portal/ui";
import { getProducts, getSaleListings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Wishlist" };

export default async function AccountWishlistPage() {
  const [products, listings] = await Promise.all([getProducts(), getSaleListings()]);
  // Full lists are passed down; the wishlist ids live in the client store and are resolved there.
  const catalog: WishItem[] = [
    ...products.map((p) => ({ id: p.id, kind: "product" as const, name: p.name, price: p.price, compareAt: p.compareAtPrice, media: p.media, href: `/parts/p/${p.slug}` })),
    ...listings.map(({ listing, model }) => ({
      id: listing.id,
      kind: "motorcycle" as const,
      name: `${model.year} ${model.make} ${model.model}`,
      subtitle: `${listing.condition} · ${listing.mileage.toLocaleString()} mi`,
      price: listing.price,
      compareAt: listing.msrp,
      media: listing.media,
      href: `/motorcycles/${listing.slug}`,
    })),
  ];

  return (
    <>
      <PageHeader title="Wishlist" description="Parts, gear and bikes you saved." />
      <WishlistView catalog={catalog} />
    </>
  );
}
