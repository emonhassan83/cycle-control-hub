import type { Metadata } from "next";
import { WishlistView, type WishItem } from "@/components/account/WishlistView";
import { PageHeader } from "@/components/portal/ui";
import { getWishlist } from "@/lib/data/account";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Wishlist" };

const hrefFor = (kind: string, slug: string | null) =>
  !slug ? "/parts" : kind === "product" ? `/parts/p/${slug}` : kind === "listing" ? `/motorcycles/${slug}` : "/rentals";

export default async function AccountWishlistPage() {
  await requireRole("customer", "/account");
  const raw = await getWishlist();
  const items: WishItem[] = raw.map((w) => ({
    id: w.id,
    kind: w.kind,
    refId: String(w.refId),
    name: w.title ?? "Unavailable item",
    price: w.price ?? null,
    media: w.media ?? "part-brake",
    href: hrefFor(w.kind, w.slug),
    available: !!w.available,
    alertBelow: w.alertBelow ?? null,
  }));

  return (
    <>
      <PageHeader title="Wishlist" description="Parts, gear and bikes you saved." />
      <WishlistView items={items} />
    </>
  );
}
