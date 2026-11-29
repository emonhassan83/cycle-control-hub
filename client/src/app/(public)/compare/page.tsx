import type { Metadata } from "next";
import { PageIntro } from "@/components/layout/PageIntro";
import { CompareView } from "@/components/marketplace/CompareView";
import { getModelOffers } from "@/components/marketplace/offers";
import { getMotorcycles } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Compare motorcycles",
  description: "Compare up to three motorcycles side by side: power, torque, weight, seat height, rider aids and price to rent or buy.",
};

export default async function ComparePage() {
  const [models, offers] = await Promise.all([getMotorcycles(), getModelOffers()]);
  return (
    <>
      <PageIntro
        size="sm"
        eyebrow="Side by side"
        title="Compare bikes"
        description="Line up to three models and see where each one wins."
        crumbs={[{ label: "Compare" }]}
      />
      <CompareView models={models} offers={offers} />
    </>
  );
}
