import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Gauge, MapPin, Mountain } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ExperienceEnquiry } from "@/components/rentals/ExperienceEnquiry";
import { Badge, SectionHeading } from "@/components/ui/primitives";
import { getBranch, getExperienceBySlug, getExperiences } from "@/lib/data/catalog";
import { formatNumber, formatPrice, titleCase } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return (await getExperiences()).map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const e = await getExperienceBySlug((await params).slug);
  if (!e) return { title: "Experience not found" };
  return { title: e.name, description: e.summary };
}

const included = [
  "Premium motorcycle for the whole trip",
  "Premium Protection and roadside assistance",
  "Road captain and support vehicle",
  "Hotels, breakfasts and a welcome dinner",
  "Fuel for the route",
  "Pre-loaded GPS route",
];

export default async function ExperienceDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const exp = await getExperienceBySlug(slug);
  if (!exp) notFound();
  const branch = await getBranch(exp.startBranchId);

  const perDay = Math.round(exp.distanceMi / exp.days);
  const itinerary = Array.from({ length: exp.days }, (_, i) => {
    const day = i + 1;
    const stop = exp.highlights[(day - 2 + exp.highlights.length) % exp.highlights.length];
    if (day === 1) return { day, title: `Depart ${branch?.city ?? "base"}`, text: `Briefing, bike handover and an easy first leg of about ${perDay} mi to find your rhythm.` };
    if (day === exp.days) return { day, title: `Return to ${branch?.city ?? "base"}`, text: `A final scenic stretch and farewell lunch, then bikes back at ${branch?.name ?? "the branch"}.` };
    return { day, title: stop, text: `About ${perDay} mi of the route today, with time to stop at ${stop} and enjoy dinner with the group.` };
  });

  return (
    <>
      <PageIntro
        mediaKey={exp.media}
        eyebrow={exp.region}
        title={exp.name}
        description={exp.summary}
        crumbs={[{ label: "Experiences", href: "/experiences" }, { label: exp.name }]}
        size="lg"
      >
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/85">
          <li>{exp.days} days</li>
          <li className="inline-flex items-center gap-1.5"><Gauge className="h-4 w-4 text-brass" aria-hidden="true" />{formatNumber(exp.distanceMi)} mi</li>
          <li className="inline-flex items-center gap-1.5"><Mountain className="h-4 w-4 text-brass" aria-hidden="true" /><Badge tone="brass">{titleCase(exp.difficulty)}</Badge></li>
        </ul>
      </PageIntro>

      <section className="py-16 lg:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-16">
            <Reveal>
              <SectionHeading eyebrow="Highlights" title="On the road" />
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {exp.highlights.map((h) => (
                  <li key={h} className="rounded-md bg-bone p-4 text-sm font-semibold">{h}</li>
                ))}
              </ul>
            </Reveal>

            <div>
              <Reveal><SectionHeading eyebrow="Itinerary" title="Day by day" /></Reveal>
              <ol className="mt-8 border-l border-line">
                {itinerary.map((d) => (
                  <li key={d.day} className="relative pb-8 pl-8 last:pb-0">
                    <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white" aria-hidden="true">{d.day}</span>
                    <Reveal>
                      <p className="eyebrow text-brass-strong">Day {d.day}</p>
                      <h3 className="mt-1 text-lg font-bold">{d.title}</h3>
                      <p className="mt-1 text-sm text-muted">{d.text}</p>
                    </Reveal>
                  </li>
                ))}
              </ol>
            </div>

            <Reveal>
              <SectionHeading eyebrow="Included" title="What's in the price" />
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {included.map((i) => (
                  <li key={i} className="flex gap-3 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" />{i}</li>
                ))}
              </ul>
            </Reveal>
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Enquire">
            <div className="rounded-md border border-line bg-white p-6">
              <p className="eyebrow text-muted">From</p>
              <p className="tabular text-4xl font-bold">{formatPrice(exp.priceFrom)}<span className="ml-1 text-xs font-medium text-muted">per rider</span></p>
              {branch && (
                <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin className="h-4 w-4" aria-hidden="true" />Starts at <Link href={`/rentals/location/${branch.slug}`} className="font-semibold text-ink underline underline-offset-2 hover:text-brass-strong">{branch.name}</Link>
                </p>
              )}
              <div className="mt-6 border-t border-line pt-6"><ExperienceEnquiry experience={exp.name} /></div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
