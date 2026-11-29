import type { Metadata } from "next";
import { PageIntro } from "@/components/layout/PageIntro";
import { BikeFinder } from "@/components/marketplace/BikeFinder";
import { getModelOffers } from "@/components/marketplace/offers";
import { getMotorcycles } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Bike finder",
  description: "Answer six quick questions and get a ranked shortlist of motorcycles to rent or buy, with a clear reason for each match.",
};

export default async function FinderPage() {
  const [models, offers] = await Promise.all([getMotorcycles(), getModelOffers()]);
  return (
    <>
      <PageIntro
        size="sm"
        eyebrow="Smart bike finder"
        title="Which bike is right for you?"
        description="Six questions, a ranked shortlist, and a plain-language reason for every match."
        crumbs={[{ label: "Motorcycles", href: "/motorcycles" }, { label: "Finder" }]}
        mediaKey="scene-dusk"
      />
      <div className="container-page py-12 lg:py-16">
        <BikeFinder models={models} offers={offers} />
      </div>
    </>
  );
}
