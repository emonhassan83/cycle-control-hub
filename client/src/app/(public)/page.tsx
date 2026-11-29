import Link from "next/link";
import { ArrowRight, CalendarCheck, QrCode, ShieldCheck, Wrench } from "lucide-react";
import { ExperienceCard, ProductCard, RentalCard } from "@/components/commerce/cards";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { HomeHero } from "@/components/home/HomeHero";
import { Marquee } from "@/components/home/Marquee";
import { Media } from "@/components/media/Media";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import {
  getBranches,
  getBrands,
  getCategories,
  getDeals,
  getExperiences,
  getMakes,
  getPlans,
  searchRentals,
} from "@/lib/data/catalog";
import { formatPrice, titleCase } from "@/lib/utils";
import type { MotorcycleCategory } from "@/types";

const styles: { category: MotorcycleCategory; media: string; blurb: string }[] = [
  { category: "adventure", media: "bike-adventure-blue", blurb: "Pavement, gravel and everything between." },
  { category: "touring", media: "bike-touring-black", blurb: "All-day comfort and room for luggage." },
  { category: "cruiser", media: "bike-cruiser-black", blurb: "Low, relaxed and full of torque." },
  { category: "naked", media: "bike-naked-cyan", blurb: "Light, upright and fun everywhere." },
  { category: "sport", media: "bike-sport-green", blurb: "Precision for canyon roads." },
  { category: "electric", media: "bike-electric-blue", blurb: "Silent, instant, zero fuel stops." },
];

export default async function HomePage() {
  const [branches, makes, rentals, experiences, deals, gearCats, partCats, brands, plans] = await Promise.all([
    getBranches(),
    getMakes(),
    searchRentals(),
    getExperiences(),
    getDeals(),
    getCategories("gear"),
    getCategories("parts"),
    getBrands(),
    getPlans("customer"),
  ]);

  // one card per model, best-rated branch first
  const featured = Object.values(
    rentals
      .sort((a, b) => b.offer.rating - a.offer.rating)
      .reduce<Record<string, (typeof rentals)[number]>>((acc, r) => {
        acc[r.model.id] ??= r;
        return acc;
      }, {}),
  ).slice(0, 8);

  const memberPlan = plans.find((p) => p.highlighted) ?? plans[0];

  return (
    <>
      <HomeHero branches={branches} makes={makes} />

      <Marquee
        items={[
          "Members save up to 15% on rentals",
          "Free shipping on parts over $99",
          "QR express pickup at every location",
          "Winter service special: 20% off major service",
          "Certified pre-owned with 12-month warranty",
        ]}
      />

      {/* Featured fleet */}
      <section id="featured" className="py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow="The fleet"
              title={<>Ride something <span className="text-brass-strong">remarkable</span></>}
              description="Late-model bikes, maintained by our own mechanics and ready with luggage, phone mounts and a full tank."
              action={<ButtonLink href="/rentals" variant="outline">All rentals <ArrowRight className="h-4 w-4" /></ButtonLink>}
            />
          </Reveal>
        </div>
        <div className="mt-12 overflow-x-auto pb-4 [scrollbar-width:thin]" data-lenis-prevent>
          <ul className="container-page flex snap-x snap-mandatory gap-5">
            {featured.map((r, i) => (
              <li key={r.offer.id} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-[23%]">
                <Reveal delay={Math.min(i, 4) * 0.08}>
                  <RentalCard model={r.model} offer={r.offer} branch={r.branch} />
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Ride styles */}
      <section className="bg-bone py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Find your style" title="What kind of rider are you?" />
          </Reveal>
          <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {styles.map((s, i) => (
              <Reveal key={s.category} delay={i * 0.06}>
                <Link
                  href={`/rentals?category=${s.category}`}
                  className="group flex h-full flex-col overflow-hidden rounded-md border border-line bg-white transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(22,24,28,0.35)]"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Media mediaKey={s.media} className="transition-transform duration-700 ease-out group-hover:scale-105" />
                  </div>
                  <div className="p-4 sm:p-6">
                    <h3 className="display text-2xl sm:text-4xl">{titleCase(s.category)}</h3>
                    <p className="mt-1 hidden text-sm text-muted sm:block">{s.blurb}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.12em] text-brass-strong">
                      Browse <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Shop by your bike */}
      <section className="grain relative overflow-hidden bg-asphalt py-20 text-white lg:py-28">
        <Media mediaKey="scene-dusk" className="opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-asphalt via-asphalt/90 to-asphalt/40" />
        <div className="container-page relative grid grid-cols-1 gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <p className="eyebrow text-brass">My Garage</p>
            <h2 className="display mt-3 text-5xl sm:text-6xl">Parts that fit. Guaranteed.</h2>
            <p className="mt-5 max-w-lg text-white/75">
              Tell us what you ride and we&apos;ll show only the parts, tires and accessories confirmed to fit — OEM and aftermarket.
              Save it to your garage for maintenance reminders.
            </p>
            <div className="mt-8 max-w-2xl">
              <VehicleSelector makes={makes} tone="dark" />
            </div>
          </Reveal>
          <Reveal delay={0.15}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
              {partCats.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/parts/category/${c.slug}`}
                    className="flex h-full items-center justify-between rounded-sm border border-white/10 bg-white/5 px-4 py-4 text-sm font-semibold transition-colors hover:border-brass hover:text-brass"
                  >
                    {c.name} <ArrowRight className="h-4 w-4 opacity-50" />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Experiences */}
      <section className="py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow="Destinations"
              title="Roads worth the trip"
              description="Guided and self-guided routes from each of our locations, with hotels, support and the right bike included."
              action={<ButtonLink href="/experiences" variant="outline">All experiences <ArrowRight className="h-4 w-4" /></ButtonLink>}
            />
          </Reveal>
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {experiences.slice(0, 3).map((e, i) => (
              <Reveal key={e.id} delay={i * 0.08} className={i === 0 ? "sm:col-span-2 lg:col-span-2" : undefined}>
                <ExperienceCard {...e} className={i === 0 ? "sm:aspect-[16/10] lg:aspect-auto lg:h-full" : undefined} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How renting works */}
      <section id="how-it-works" className="border-y border-line bg-white py-20">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Book in minutes. Ride in ten." align="center" />
          </Reveal>
          <ol className="mt-14 grid grid-cols-1 gap-10 md:grid-cols-4">
            {[
              { icon: CalendarCheck, title: "Reserve online", body: "Live availability, transparent pricing and no hidden fees." },
              { icon: ShieldCheck, title: "Verify once", body: "Upload your licence and choose Basic or Premium protection." },
              { icon: QrCode, title: "QR express pickup", body: "Scan in at the counter. Walk-around and agreement are digital." },
              { icon: Wrench, title: "Ride supported", body: "24/7 roadside assistance and a mechanic network on every route." },
            ].map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.1} className="relative">
                <span className="display text-6xl text-bone">0{i + 1}</span>
                <s.icon className="-mt-6 ml-10 h-8 w-8 text-brass-strong" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Deals */}
      <section className="py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow="Deals"
              title="This week's best prices"
              action={<ButtonLink href="/deals" variant="outline">All deals <ArrowRight className="h-4 w-4" /></ButtonLink>}
            />
          </Reveal>
          <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {deals.slice(0, 4).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}>
                <ProductCard product={p} brand={brands.find((b) => b.id === p.brandId)} />
              </Reveal>
            ))}
          </div>
          <div className="mt-14 flex flex-wrap gap-3">
            {gearCats.map((c) => (
              <Link key={c.id} href={`/parts/category/${c.slug}`} className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Membership + business */}
      <section className="grid grid-cols-1 lg:grid-cols-2">
        <div className="grain relative overflow-hidden bg-ink px-6 py-20 text-white sm:px-12 lg:px-16 lg:py-28">
          <Media mediaKey="scene-coast" className="opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
          <Reveal className="relative max-w-lg">
            <p className="eyebrow text-brass">Membership</p>
            <h2 className="display mt-3 text-5xl">{memberPlan?.name ?? "Membership"}: ride more, pay less</h2>
            <ul className="mt-6 space-y-2 text-white/80">
              {(memberPlan?.features ?? []).slice(1, 5).map((f) => (
                <li key={f} className="flex gap-2"><span className="text-brass">—</span>{f}</li>
              ))}
            </ul>
            {memberPlan && <p className="mt-6 text-sm text-white/60">From {formatPrice(memberPlan.priceMonthly, { cents: true })}/month. Cancel anytime.</p>}
            <ButtonLink href="/membership" className="mt-8">See membership plans</ButtonLink>
          </Reveal>
        </div>
        <div className="relative overflow-hidden bg-bone px-6 py-20 sm:px-12 lg:px-16 lg:py-28">
          <Reveal className="relative max-w-lg">
            <p className="eyebrow text-brass-strong">For business</p>
            <h2 className="display mt-3 text-5xl">Run your fleet on CycleHub</h2>
            <p className="mt-5 text-muted">
              Rentals, sales, parts, service and payouts in one platform. Built for independent rental shops and multi-branch dealers.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 border-y border-line py-6">
              {[
                [String(branches.length), "Branches"],
                [String(rentals.length), "Rental offers"],
                [String(experiences.length), "Guided routes"],
              ].map(([n, l]) => (
                <div key={l}>
                  <p className="display text-4xl">{n}</p>
                  <p className="mt-1 text-xs text-muted">{l}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/for-business" variant="ink">List your fleet</ButtonLink>
              <ButtonLink href="/service" variant="outline">Book a service</ButtonLink>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
