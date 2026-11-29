import type { Metadata } from "next";
import { Bike } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { ISO_RE } from "@/components/rentals/dates";
import { BookingFlow } from "@/components/rentals/BookingFlow";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { getInsuranceOptions, getRentalAddOns, getRentalOfferById, getRentalOffersForModel } from "@/lib/data/catalog";
import type { InsuranceTier } from "@/types";

export const metadata: Metadata = {
  title: "Book your rental",
  description: "Reserve your motorcycle in four steps: trip, protection, rider details and payment.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function BookRentalPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const picked = await getRentalOfferById(one(sp.offer));

  const body = picked
    ? await (async () => {
        const [offers, insuranceOptions, addOns] = await Promise.all([
          getRentalOffersForModel(picked.model.id),
          getInsuranceOptions(),
          getRentalAddOns(),
        ]);
        const start = ISO_RE.test(one(sp.start)) ? one(sp.start) : "";
        const end = ISO_RE.test(one(sp.end)) && one(sp.end) >= start ? one(sp.end) : "";
        const insurance: InsuranceTier = one(sp.insurance) === "premium" ? "premium" : "basic";
        const addons = one(sp.addons).split(",").filter((id) => addOns.some((a) => a.id === id));
        return (
          <BookingFlow
            key={picked.offer.id}
            model={picked.model}
            offers={offers}
            insuranceOptions={insuranceOptions}
            addOns={addOns}
            initial={{ offerId: picked.offer.id, start: start && end ? start : "", end: start && end ? end : "", insurance, addons }}
          />
        );
      })()
    : (
      <EmptyState
        icon={<Bike className="h-10 w-10" strokeWidth={1.2} />}
        title="Choose a motorcycle to book"
        description="We couldn't find that rental offer. Pick a bike and dates first."
        action={<ButtonLink href="/rentals">Browse rentals</ButtonLink>}
      />
    );

  return (
    <>
      <PageIntro
        mediaKey="scene-dusk"
        eyebrow="Booking"
        title="Reserve your ride"
        crumbs={[{ label: "Rentals", href: "/rentals" }, { label: "Book" }]}
        size="sm"
      />
      <section className="py-12 lg:py-16">
        <div className="container-page">{body}</div>
      </section>
    </>
  );
}
