import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { ListingCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { FinanceCalculator } from "@/components/marketplace/FinanceCalculator";
import { Gallery, type GalleryItem } from "@/components/marketplace/Gallery";
import { ListingActions } from "@/components/marketplace/ListingActions";
import { Reveal } from "@/components/motion/Reveal";
import { Badge, Price, SectionHeading } from "@/components/ui/primitives";
import { getSaleListingBySlug, getSaleListings } from "@/lib/data/catalog";
import { formatNumber, formatPrice, titleCase } from "@/lib/utils";

export async function generateStaticParams() {
  return (await getSaleListings()).map((r) => ({ slug: r.listing.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await getSaleListingBySlug(slug);
  if (!r) return { title: "Motorcycle not found" };
  const name = `${r.model.year} ${r.model.make} ${r.model.model}`;
  return {
    title: `${name} — ${titleCase(r.listing.condition)}`,
    description: `${name} for ${formatPrice(r.listing.price)} at ${r.branch.name}, ${r.branch.city}. ${r.model.tagline}`,
  };
}

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await getSaleListingBySlug(slug);
  if (!r) notFound();
  const { listing, model, branch } = r;
  const name = `${model.year} ${model.make} ${model.model}`;
  const s = model.specs;

  const all = await getSaleListings();
  const similar = all
    .filter((x) => x.listing.id !== listing.id && x.listing.status !== "sold" && x.listing.status !== "draft")
    .map((x) => ({
      x,
      score: (x.model.category === model.category ? 2 : 0) + (x.model.make === model.make ? 1 : 0) + (Math.abs(x.listing.price - listing.price) < 6000 ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((v) => v.x);

  const tone = listing.condition === "new" ? "trail" : listing.condition === "certified" ? "brass" : "neutral";
  const gallery: GalleryItem[] = [
    { mediaKey: listing.media, label: "Front view", tone: "light" },
    { mediaKey: listing.media, label: "Studio dark", tone: "dark" },
    { mediaKey: listing.media, label: "Cool tone", tone: "light", filter: "hue-rotate-[18deg] saturate-75" },
    { mediaKey: "scene-mountains", label: "On the road", tone: "light" },
  ];

  const specRows: [string, string][] = [
    ["Engine", s.engine],
    ["Displacement", `${formatNumber(s.displacementCc)} cc`],
    ["Power", `${s.powerHp} hp`],
    ["Torque", `${s.torqueNm} Nm`],
    ["Wet weight", `${s.wetWeightKg} kg`],
    ["Seat height", `${s.seatHeightMm} mm`],
    ["Fuel capacity", `${s.fuelCapacityL} L`],
    ["Transmission", s.transmission],
    ["ABS", s.abs ? "Yes" : "No"],
    ["Cruise control", s.cruiseControl ? "Yes" : "No"],
    ["Rider modes", String(s.riderModes)],
  ];

  const facts: [string, string][] = [
    ["Mileage", `${formatNumber(listing.mileage)} mi`],
    ["Colour", listing.color],
    ["VIN (last 6)", listing.vinLast6],
    ["Listed", new Date(`${listing.listedAt}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })],
  ];

  return (
    <>
      <PageIntro
        size="sm"
        eyebrow={`${model.make} · ${titleCase(model.category)}`}
        title={name}
        crumbs={[{ label: "Motorcycles", href: "/motorcycles" }, { label: `${model.make} ${model.model}` }]}
      />

      <div className="container-page grid grid-cols-1 gap-10 py-10 lg:grid-cols-[1fr_24rem] lg:py-14">
        <div className="min-w-0 space-y-12">
          <Reveal><Gallery items={gallery} /></Reveal>

          <Reveal>
            <h2 className="text-2xl font-bold">About this bike</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted">{model.description}</p>
            <h3 className="eyebrow mt-8 text-muted">Features &amp; extras</h3>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[...listing.features, ...model.highlights].map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" aria-hidden="true" /> {f}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal>
            <h2 className="text-2xl font-bold">Specifications</h2>
            <dl className="mt-4 divide-y divide-line rounded-md border border-line bg-white">
              {specRows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-2 gap-4 px-5 py-3 text-sm">
                  <dt className="text-muted">{k}</dt>
                  <dd className="tabular font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal><FinanceCalculator price={listing.price} /></Reveal>
        </div>

        <aside className="min-w-0">
          <div className="space-y-6 lg:sticky lg:top-24">
            <Reveal>
              <div className="rounded-md border border-line bg-white p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={tone}>{titleCase(listing.condition)}</Badge>
                  {listing.status === "reserved" && <Badge tone="caution">Reserved</Badge>}
                </div>
                <div className="mt-4">
                  <Price amount={listing.price} size="lg" />
                  {listing.msrp && listing.msrp > listing.price && (
                    <p className="mt-1 text-sm text-muted">
                      MSRP <span className="tabular line-through">{formatPrice(listing.msrp)}</span>{" "}
                      <span className="font-semibold text-trail">Save {formatPrice(listing.msrp - listing.price)}</span>
                    </p>
                  )}
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-4 text-sm">
                  {facts.map(([k, v]) => (
                    <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="tabular font-semibold">{v}</dd></div>
                  ))}
                </dl>
                <div className="mt-5">
                  <ListingActions
                    listingId={listing.id}
                    modelId={model.id}
                    title={name}
                    price={listing.price}
                    media={listing.media}
                    branchName={branch.name}
                    reserved={listing.status === "reserved"}
                  />
                </div>
              </div>
            </Reveal>
            <Reveal>
              <div className="rounded-md border border-line bg-white p-6 text-sm">
                <p className="eyebrow text-muted">Sold by</p>
                <p className="mt-1 text-lg font-bold">{branch.name}</p>
                <p className="mt-2 flex items-start gap-2 text-muted"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {branch.address}, {branch.city}, {branch.state}</p>
                <p className="mt-1 flex items-center gap-2 text-muted"><Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> {branch.phone}</p>
                <p className="mt-3 text-xs text-muted">{branch.hours}</p>
              </div>
            </Reveal>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="border-t border-line bg-bone py-14 lg:py-20">
          <div className="container-page">
            <Reveal><SectionHeading eyebrow="Keep looking" title="Similar bikes" /></Reveal>
            <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((x, i) => (
                <Reveal as="li" key={x.listing.id} delay={i * 0.06}>
                  <ListingCard listing={x.listing} model={x.model} branch={x.branch} className="h-full" />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
      <div className="h-24" aria-hidden="true" />
    </>
  );
}
