import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import { Media } from "@/components/media/Media";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { RentalConfigurator } from "@/components/rentals/RentalConfigurator";
import { Badge, Rating, SectionHeading } from "@/components/ui/primitives";
import { getMotorcycleBySlug, getRentalOfferById, getRentalOffersForModel, getReviewSummary, getReviews } from "@/lib/data/catalog";
import { getSession } from "@/lib/session";
import { WriteReviewButton } from "@/components/shop/Reviews";
import { cn, formatDate, titleCase } from "@/lib/utils";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const m = await getMotorcycleBySlug((await params).slug);
  if (!m) return { title: "Motorcycle not found" };
  return { title: `Rent the ${m.year} ${m.make} ${m.model}`, description: m.tagline };
}

export default async function RentalDetailPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const model = await getMotorcycleBySlug(slug);
  if (!model) notFound();

  const [offers, reviews, summary, session] = await Promise.all([
    getRentalOffersForModel(model.id),
    getReviews(model.id, "model"),
    getReviewSummary(model.id, "model"),
    getSession(),
  ]);
  if (offers.length === 0) notFound();

  const loc = Array.isArray(sp.location) ? sp.location[0] : sp.location;
  const rate = Array.isArray(sp.offer) ? sp.offer[0] : sp.offer;
  const active = offers.find((o) => o.offer.id === rate) ?? offers.find((o) => o.branch.slug === loc) ?? offers[0];
  const detail = await getRentalOfferById(active.offer.id);
  if (!detail) notFound();
  const { offer, branch, insuranceOptions, addOns } = detail;
  const s = model.specs;

  const specRows: [string, string][] = [
    ["Engine", s.engine],
    ["Displacement", `${s.displacementCc} cc`],
    ["Power", `${s.powerHp} hp`],
    ["Torque", `${s.torqueNm} Nm`],
    ["Wet weight", `${s.wetWeightKg} kg`],
    ["Seat height", `${s.seatHeightMm} mm`],
    ["Fuel capacity", `${s.fuelCapacityL} L`],
    ["Transmission", s.transmission],
    ["ABS", s.abs ? "Yes" : "No"],
    ["Cruise control", s.cruiseControl ? "Yes" : "No"],
    ["Rider modes", String(s.riderModes)],
    ["Colour", model.color],
  ];

  return (
    <>
      <PageIntro
        mediaKey={branch.media}
        eyebrow={`${model.year} ${model.make}`}
        title={model.model}
        description={model.tagline}
        crumbs={[{ label: "Rentals", href: "/rentals" }, { label: model.model }]}
        size="sm"
      >
        <div className="flex flex-wrap items-center gap-4">
          <Badge tone="brass">{titleCase(model.category)}</Badge>
          {summary.count > 0 && <Rating value={summary.average} count={summary.count} tone="dark" />}
          <span className="flex items-center gap-1.5 text-sm text-white/80"><MapPin className="h-4 w-4 text-brass" aria-hidden="true" />Pickup: {branch.name}</span>
        </div>
      </PageIntro>

      <section className="py-12 lg:py-16">
        <div className="container-page grid grid-cols-1 gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-bone">
            <Media mediaKey={model.media} priority sizes="(min-width:1024px) 60vw, 100vw" />
          </div>
          <Reveal>
            <p className="text-lg leading-relaxed text-muted">{model.description}</p>
            <ul className="mt-6 space-y-2.5">
              {model.highlights.map((h) => (
                <li key={h} className="flex gap-3 text-sm font-medium"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{h}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {offers.length > 1 && (
        <section aria-labelledby="pick-branch" className="border-y border-line bg-white py-8">
          <div className="container-page">
            <h2 id="pick-branch" className="eyebrow mb-4 text-muted">Pickup location</h2>
            <ul className="flex flex-wrap gap-2">
              {offers.map((o) => {
                const on = o.offer.id === offer.id;
                return (
                  <li key={o.offer.id}>
                    <Link
                      href={`/rentals/${model.slug}?offer=${o.offer.id}`}
                      scroll={false}
                      aria-current={on ? "true" : undefined}
                      className={cn("inline-flex flex-col rounded-sm border px-4 py-2.5 text-sm transition-colors", on ? "border-ink bg-ink text-white" : "border-line hover:border-ink")}
                    >
                      <span className="font-bold">{o.branch.city}, {o.branch.state}</span>
                      <span className={cn("tabular text-xs", on ? "text-white/70" : "text-muted")}>${o.offer.dailyRate}/day · {o.offer.unitsAvailable === 0 ? "fully booked" : `${o.offer.unitsAvailable} available`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      <section id="book" className="scroll-mt-24 bg-bone py-16 pb-28 lg:py-24 lg:pb-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Plan your trip" title="Dates, protection &amp; add-ons" />
          </Reveal>
          <div className="mt-10">
            <RentalConfigurator
              key={offer.id}
              offer={offer}
              title={`${model.make} ${model.model} · ${branch.city}`}
              insuranceOptions={insuranceOptions}
              addOns={addOns}
              rating={summary.count > 0 ? summary : undefined}
            />
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Specifications" title="The numbers" />
          </Reveal>
          <dl className="mt-10 grid grid-cols-1 gap-x-12 border-t border-ink sm:grid-cols-2">
            {specRows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-3.5 text-sm">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-bone py-16 lg:py-24">
        <div className="container-page">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading eyebrow="Rider reviews" title="What riders say" />
              <WriteReviewButton productName={`${model.make} ${model.model}`} targetType="model" targetId={model.id} signedIn={Boolean(session)} path={`/rentals/${model.slug}`} />
            </div>
          </Reveal>
          {reviews.length > 0 ? (
            <ul className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {reviews.map((r) => (
                <li key={r.id}>
                  <Reveal className="h-full">
                    <article className="h-full rounded-md border border-line bg-white p-6">
                      <Rating value={r.rating} />
                      <h3 className="mt-3 font-bold">{r.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{r.body}</p>
                      <p className="mt-4 text-xs text-muted">
                        <span className="font-semibold text-ink">{r.author}</span>
                        {r.verified && " · Verified rider"}{r.ride && ` · ${r.ride}`} · {formatDate(r.date)}
                      </p>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-8 text-muted">No reviews yet. Be the first to share how it rides.</p>
          )}
        </div>
      </section>
    </>
  );
}
