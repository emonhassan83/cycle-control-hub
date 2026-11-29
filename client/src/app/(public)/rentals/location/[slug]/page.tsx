import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock, MapPin, Phone } from "lucide-react";
import { ExperienceCard, RentalCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, SectionHeading } from "@/components/ui/primitives";
import { getBranchBySlug, getBranches, getExperiences, searchRentals } from "@/lib/data/catalog";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return (await getBranches()).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const branch = await getBranchBySlug((await params).slug);
  if (!branch) return { title: "Location not found" };
  return { title: `Motorcycle rentals in ${branch.city}, ${branch.state}`, description: branch.blurb };
}

export default async function BranchRentalsPage({ params }: { params: Params }) {
  const { slug } = await params;
  const branch = await getBranchBySlug(slug);
  if (!branch) notFound();

  const [fleet, experiences] = await Promise.all([searchRentals({ location: slug }), getExperiences()]);
  const rides = experiences.filter((e) => e.startBranchId === branch.id);

  return (
    <>
      <PageIntro
        mediaKey={branch.media}
        eyebrow={branch.region}
        title={branch.name}
        description={branch.blurb}
        crumbs={[{ label: "Locations", href: "/locations" }, { label: branch.city }]}
      >
        <ul className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/85">
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brass" aria-hidden="true" />{branch.address}</li>
          <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-brass" aria-hidden="true" />{branch.hours}</li>
          <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-brass" aria-hidden="true" /><a href={`tel:${branch.phone.replace(/[^\d+]/g, "")}`} className="hover:text-brass">{branch.phone}</a></li>
        </ul>
      </PageIntro>

      <section className="py-16 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow="Available here"
              title={<>Fleet in {branch.city}</>}
              action={<ButtonLink href={`/rentals?location=${branch.slug}`} variant="outline">Filter &amp; search</ButtonLink>}
            />
          </Reveal>
          {fleet.length > 0 ? (
            <ul className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {fleet.map((r, i) => (
                <li key={r.offer.id}>
                  <Reveal delay={Math.min(i % 4, 3) * 0.06}>
                    <RentalCard model={r.model} offer={r.offer} branch={r.branch} />
                  </Reveal>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState className="mt-10" title="No bikes listed at this branch yet" action={<ButtonLink href="/rentals">Browse all rentals</ButtonLink>} />
          )}
        </div>
      </section>

      {rides.length > 0 && (
        <section className="bg-bone py-16 lg:py-24">
          <div className="container-page">
            <Reveal>
              <SectionHeading eyebrow="Guided rides" title={<>Start from {branch.city}</>} />
            </Reveal>
            <ul className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rides.map((e) => (
                <li key={e.id}>
                  <Reveal>
                    <ExperienceCard slug={e.slug} name={e.name} region={e.region} days={e.days} distanceMi={e.distanceMi} priceFrom={e.priceFrom} media={e.media} />
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
