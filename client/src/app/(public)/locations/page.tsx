import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, MapPin, Phone } from "lucide-react";
import { Media } from "@/components/media/Media";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { getBranches, searchRentals } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Locations",
  description: "CycleHub rental branches across the US: addresses, hours and the bikes available at each.",
};

/** Rough map positions (percent of panel) for the stylised overview. */
const pins: Record<string, [number, number]> = {
  denver: [38, 40],
  "las-vegas": [20, 50],
  "los-angeles": [10, 60],
  asheville: [78, 52],
  miami: [86, 90],
};

export default async function LocationsPage() {
  const branches = await getBranches();
  const counts = await Promise.all(branches.map(async (b) => (await searchRentals({ location: b.slug })).length));

  return (
    <>
      <PageIntro
        mediaKey="scene-desert"
        eyebrow="Locations"
        title={<>Pick up <span className="text-brass">anywhere</span></>}
        description="Five branches, from the Pacific Coast to the Florida Keys. Same standards, same express pickup."
        crumbs={[{ label: "Locations" }]}
      />

      <section className="py-16 lg:py-24">
        <div className="container-page grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-asphalt lg:sticky lg:top-28" role="img" aria-label="Stylised map of CycleHub branch locations">
              <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,#8a919c_1px,transparent_1px)] [background-size:18px_18px]" />
              {branches.map((b) => {
                const [x, y] = pins[b.slug] ?? [50, 50];
                return (
                  <Link
                    key={b.id}
                    href={`/rentals/location/${b.slug}`}
                    className="group absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${x}%`, top: `${y}%` }}
                    aria-label={`${b.name}`}
                  >
                    <span className="block h-3.5 w-3.5 rounded-full bg-brass ring-4 ring-brass/30 transition-transform group-hover:scale-125" />
                    <span className="eyebrow absolute left-5 top-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] text-white">{b.city}</span>
                  </Link>
                );
              })}
            </div>
          </Reveal>

          <ul className="space-y-5">
            {branches.map((b, i) => (
              <li key={b.id}>
                <Reveal delay={Math.min(i, 3) * 0.06}>
                  <article className="grid grid-cols-1 overflow-hidden rounded-md border border-line bg-white sm:grid-cols-[200px_1fr]">
                    <div className="relative min-h-40"><Media mediaKey={b.media} sizes="200px" /></div>
                    <div className="p-5">
                      <p className="eyebrow text-brass-strong">{b.region}</p>
                      <h2 className="display mt-1 text-3xl">{b.name}</h2>
                      <ul className="mt-3 space-y-1.5 text-sm text-muted">
                        <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{b.address}</li>
                        <li className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{b.hours}</li>
                        <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{b.phone}</li>
                      </ul>
                      <Link href={`/rentals/location/${b.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-brass-strong hover:text-ink">
                        {counts[i]} bikes available <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
