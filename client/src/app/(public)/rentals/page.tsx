import type { Metadata } from "next";
import Link from "next/link";
import { Bike, CalendarCheck, Check, KeyRound, Search, ShieldCheck } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { RentalCard } from "@/components/commerce/cards";
import { Reveal } from "@/components/motion/Reveal";
import { ISO_RE, fmtDay, rangeHasBooked } from "@/components/rentals/dates";
import { RentalFilters } from "@/components/rentals/RentalFilters";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, SectionHeading } from "@/components/ui/primitives";
import { getBranches, searchRentals } from "@/lib/data/catalog";
import type { MotorcycleCategory } from "@/types";

export const metadata: Metadata = {
  title: "Motorcycle rentals",
  description: "Rent a premium motorcycle across the US. Compare bikes, branches and dates, with protection and one-way-free round trips.",
};

const CATEGORIES: MotorcycleCategory[] = ["adventure", "touring", "cruiser", "sport", "naked", "scrambler", "dual-sport", "electric"];

const steps = [
  { icon: Search, title: "Find your bike", text: "Pick a location, dates and riding style." },
  { icon: CalendarCheck, title: "Reserve online", text: "Choose protection and add-ons, then book in minutes." },
  { icon: KeyRound, title: "Express pickup", text: "Show your pass, we verify your licence and hand over the keys." },
  { icon: Bike, title: "Ride and return", text: "Enjoy the road, then drop it back at the same branch." },
];

const requirements = [
  "Minimum age 21",
  "Valid motorcycle licence, verified at pickup",
  "Security deposit hold on a credit card in your name",
  "Basic or Premium protection on every rental",
  "250 mi/day included, then $0.35/mi overage",
  "Round-trip only: return to your pickup branch",
];

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function RentalsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const branches = await getBranches();
  const location = branches.some((b) => b.slug === one(sp.location)) ? one(sp.location) : "";
  const category = CATEGORIES.includes(one(sp.category) as MotorcycleCategory) ? (one(sp.category) as MotorcycleCategory) : "";
  const start = ISO_RE.test(one(sp.start)) ? one(sp.start) : "";
  const end = ISO_RE.test(one(sp.end)) ? one(sp.end) : "";
  const sort = ["price-asc", "price-desc"].includes(one(sp.sort)) ? one(sp.sort) : "";

  let results = await searchRentals({ location: location || undefined, category: category || undefined });
  const dated = Boolean(start && end && end >= start);
  if (dated) results = results.filter((r) => r.offer.unitsAvailable > 0 && !rangeHasBooked(r.offer.id, start, end, r.offer.unitsAvailable));
  results = [...results].sort((a, b) =>
    sort === "price-asc" ? a.offer.dailyRate - b.offer.dailyRate : sort === "price-desc" ? b.offer.dailyRate - a.offer.dailyRate : b.offer.rating - a.offer.rating,
  );

  return (
    <>
      <PageIntro
        mediaKey="scene-mountains"
        eyebrow="Rentals"
        title={<>Find your <span className="text-brass">ride</span></>}
        description="Late-model motorcycles, fully maintained, at five branches across America. Choose a bike and go."
        crumbs={[{ label: "Rentals" }]}
        size="sm"
      />

      <section className="py-10 lg:py-14">
        <div className="container-page">
          <RentalFilters
            current={{ location, category, start, end, sort }}
            branches={branches.map((b) => ({ slug: b.slug, label: `${b.city}, ${b.state}` }))}
            categories={CATEGORIES}
          />
          <p className="mt-6 text-sm text-muted" role="status" aria-live="polite">
            <span className="font-bold text-ink">{results.length}</span> {results.length === 1 ? "motorcycle" : "motorcycles"}
            {dated ? ` available ${fmtDay(start)} – ${fmtDay(end)}` : ""}
          </p>

          {results.length > 0 ? (
            <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {results.map((r, i) => (
                <li key={r.offer.id}>
                  <Reveal delay={Math.min(i % 4, 3) * 0.06}>
                    <RentalCard model={r.model} offer={r.offer} branch={r.branch} />
                  </Reveal>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              className="mt-6"
              icon={<Bike className="h-10 w-10" strokeWidth={1.2} />}
              title="No motorcycles match those filters"
              description="Try another location, a different style or shorter dates."
              action={<ButtonLink href="/rentals" variant="ink">Reset filters</ButtonLink>}
            />
          )}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-bone py-20 lg:py-28">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Four steps to the open road" />
          </Reveal>
          <ol className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 0.07} className="h-full">
                  <div className="h-full rounded-md border border-line bg-white p-6">
                    <div className="flex items-center justify-between">
                      <s.icon className="h-7 w-7 text-brass-strong" strokeWidth={1.5} aria-hidden="true" />
                      <span className="display text-4xl text-ink/15">0{i + 1}</span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                    <p className="mt-1 text-sm text-muted">{s.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="requirements" className="grain relative overflow-hidden bg-asphalt py-20 text-white lg:py-24">
        <div className="container-page relative grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <Reveal>
            <p className="eyebrow text-brass">Before you book</p>
            <h2 className="display mt-3 text-5xl sm:text-6xl">Rental requirements</h2>
            <p className="mt-5 max-w-md text-white/70">Simple rules that keep every rider and every bike safe. Full terms in our <Link href="/legal/rental-policy" className="underline underline-offset-2 hover:text-brass">rental policy</Link>.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {requirements.map((r) => (
                <li key={r} className="flex gap-3 rounded-sm border border-white/10 bg-white/5 p-4 text-sm">
                  {r.includes("protection") ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass" aria-hidden="true" /> : <Check className="mt-0.5 h-4 w-4 shrink-0 text-brass" aria-hidden="true" />}
                  {r}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}
