import Link from "next/link";
import { Gauge, MapPin, Users } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Badge, Price, Rating, StockBadge } from "@/components/ui/primitives";
import { cn, formatNumber, titleCase } from "@/lib/utils";
import type { Branch, Brand, MotorcycleModel, Product, RentalOffer, SaleListing } from "@/types";
import { AddToCartButton, CompareToggle, WishlistButton } from "./actions";

/* ---------------------------------------------------------- RentalCard */

export function RentalCard({ model, offer, branch, className }: { model: MotorcycleModel; offer: RentalOffer; branch: Branch; className?: string }) {
  const href = `/rentals/${model.slug}?location=${branch.slug}`;
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-md border border-line bg-white transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(22,24,28,0.35)]", className)}>
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden" aria-label={`${model.make} ${model.model} rental in ${branch.city}`}>
        <Media mediaKey={model.media} className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone="dark">{titleCase(model.category)}</Badge>
          {offer.unitsAvailable <= 1 && <Badge tone={offer.unitsAvailable === 0 ? "signal" : "caution"}>{offer.unitsAvailable === 0 ? "Fully booked" : "1 left"}</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="eyebrow text-muted">{model.make}</p>
        <h3 className="mt-1 text-lg font-bold leading-tight">
          <Link href={href} className="hover:text-brass-strong">{model.model}</Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {branch.city}, {branch.state}
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3 text-center text-xs">
          <div><dt className="text-muted">Power</dt><dd className="tabular font-semibold">{model.specs.powerHp} hp</dd></div>
          <div><dt className="text-muted">Seat</dt><dd className="tabular font-semibold">{model.specs.seatHeightMm} mm</dd></div>
          <div><dt className="text-muted">Weight</dt><dd className="tabular font-semibold">{model.specs.wetWeightKg} kg</dd></div>
        </dl>
        <div className="mt-4 flex items-end justify-between">
          <div>
            <Price amount={offer.dailyRate} suffix="/ day" />
            {offer.reviewCount > 0 && <Rating value={offer.rating} count={offer.reviewCount} className="mt-1 text-xs" />}
          </div>
          <CompareToggle modelId={model.id} />
        </div>
      </div>
    </article>
  );
}

/* --------------------------------------------------------- ListingCard */

export function ListingCard({ listing, model, branch, className }: { listing: SaleListing; model: MotorcycleModel; branch: Branch; className?: string }) {
  const href = `/motorcycles/${listing.slug}`;
  const conditionTone = listing.condition === "new" ? "trail" : listing.condition === "certified" ? "brass" : "neutral";
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-md border border-line bg-white transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(22,24,28,0.35)]", className)}>
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden" aria-label={`${model.year} ${model.make} ${model.model}`}>
        <Media mediaKey={listing.media} className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone={conditionTone}>{titleCase(listing.condition)}</Badge>
          {listing.status === "reserved" && <Badge tone="caution">Reserved</Badge>}
        </div>
      </Link>
      <WishlistButton id={listing.id} kind="listing" className="absolute right-3 top-3" />
      <div className="flex flex-1 flex-col p-5">
        <p className="eyebrow text-muted">{model.year} · {model.make}</p>
        <h3 className="mt-1 text-lg font-bold leading-tight">
          <Link href={href} className="hover:text-brass-strong">{model.model}</Link>
        </h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1"><Gauge className="h-3.5 w-3.5" aria-hidden="true" /> {formatNumber(listing.mileage)} mi</span>
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {branch.city}, {branch.state}</span>
        </div>
        <div className="mt-auto flex items-end justify-between pt-5">
          <Price amount={listing.price} compareAt={listing.msrp && listing.msrp > listing.price ? listing.msrp : undefined} />
          <CompareToggle modelId={model.id} />
        </div>
      </div>
    </article>
  );
}

/* --------------------------------------------------------- ProductCard */

export function ProductCard({
  product,
  brand,
  fitsLabel,
  className,
}: {
  product: Product;
  brand?: Brand;
  /** e.g. "Fits your 2025 BMW R 1300 GS" — pass when a vehicle is selected and it fits. */
  fitsLabel?: string;
  className?: string;
}) {
  const href = `/parts/p/${product.slug}`;
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-md border border-line bg-white transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(22,24,28,0.35)]", className)}>
      <Link href={href} className="relative block aspect-square overflow-hidden" aria-label={product.name}>
        <Media mediaKey={product.media} className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.badges.includes("deal") && <Badge tone="signal">Deal</Badge>}
          {product.badges.includes("new") && <Badge tone="dark">New</Badge>}
          {product.badges.includes("best_seller") && <Badge tone="brass">Best seller</Badge>}
          {product.origin === "oem" && <Badge>OEM</Badge>}
        </div>
      </Link>
      <WishlistButton id={product.id} className="absolute right-3 top-3" />
      <div className="flex flex-1 flex-col p-4">
        {brand && <p className="eyebrow text-muted">{brand.name}</p>}
        <h3 className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug">
          <Link href={href} className="hover:text-brass-strong">{product.name}</Link>
        </h3>
        <Rating value={product.rating} count={product.reviewCount} className="mt-2 text-xs" />
        {fitsLabel && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-trail">
            <span className="h-1.5 w-1.5 rounded-full bg-trail" aria-hidden="true" /> {fitsLabel}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <Price amount={product.price} compareAt={product.compareAtPrice} size="sm" />
          <StockBadge state={product.stock} />
        </div>
        <AddToCartButton
          className="mt-3 w-full"
          disabled={product.stock === "out_of_stock"}
          line={{ id: `product:${product.id}`, kind: "product", refId: product.id, title: product.name, subtitle: brand?.name, unitPrice: product.price, quantity: 1, media: product.media }}
        />
      </div>
    </article>
  );
}

/* ------------------------------------------------------ ExperienceCard */

export function ExperienceCard({
  slug,
  name,
  region,
  days,
  distanceMi,
  priceFrom,
  media,
  className,
}: {
  slug: string;
  name: string;
  region: string;
  days: number;
  distanceMi: number;
  priceFrom: number;
  media: string;
  className?: string;
}) {
  return (
    <Link href={`/experiences/${slug}`} className={cn("group relative block aspect-[3/4] overflow-hidden rounded-md bg-asphalt text-white", className)}>
      <Media mediaKey={media} className="transition-transform duration-[1.2s] ease-out group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-asphalt via-asphalt/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        <p className="eyebrow text-brass">{region}</p>
        <h3 className="display mt-2 text-3xl sm:text-4xl">{name}</h3>
        <div className="mt-3 flex items-center gap-4 text-sm text-white/75">
          <span>{days} days</span>
          <span>{formatNumber(distanceMi)} mi</span>
          <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" /> Guided</span>
        </div>
        <p className="mt-3 text-sm">
          From <span className="tabular font-bold">${formatNumber(priceFrom)}</span>
        </p>
      </div>
    </Link>
  );
}
