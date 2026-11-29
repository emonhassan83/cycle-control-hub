import type { Metadata } from "next";
import { Compass, Fuel, Users, Wrench } from "lucide-react";
import { ExperienceCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeading } from "@/components/ui/primitives";
import { getExperiences } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Guided ride experiences",
  description: "Multi-day guided motorcycle tours across America's greatest roads, with bike, support van and hotels sorted.",
};

const perks = [
  { icon: Users, title: "Expert road captains", text: "Small groups led by riders who know every bend." },
  { icon: Wrench, title: "Support vehicle", text: "A mechanic and luggage van follow the group." },
  { icon: Compass, title: "Hand-picked routes", text: "Scenic roads, great food and unforgettable stops." },
  { icon: Fuel, title: "Bike & fuel sorted", text: "Premium motorcycle, protection and fuel included." },
];

export default async function ExperiencesPage() {
  const experiences = await getExperiences();
  return (
    <>
      <PageIntro
        mediaKey="scene-coast"
        eyebrow="Guided experiences"
        title={<>Roads worth <span className="text-brass">remembering</span></>}
        description="Pick a route, we handle the rest: motorcycle, protection, hotels and a road captain to lead the way."
        crumbs={[{ label: "Experiences" }]}
      />
      <section className="py-16 lg:py-24">
        <div className="container-page">
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {experiences.map((e, i) => (
              <li key={e.id}>
                <Reveal delay={Math.min(i % 3, 2) * 0.08}>
                  <ExperienceCard slug={e.slug} name={e.name} region={e.region} days={e.days} distanceMi={e.distanceMi} priceFrom={e.priceFrom} media={e.media} />
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="bg-bone py-16 lg:py-24">
        <div className="container-page">
          <Reveal><SectionHeading eyebrow="Why ride guided" title="Everything but the riding" /></Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {perks.map((p, i) => (
              <li key={p.title}>
                <Reveal delay={i * 0.07} className="h-full">
                  <div className="h-full rounded-md border border-line bg-white p-6">
                    <p.icon className="h-7 w-7 text-brass-strong" strokeWidth={1.5} aria-hidden="true" />
                    <h3 className="mt-4 font-bold">{p.title}</h3>
                    <p className="mt-1 text-sm text-muted">{p.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
