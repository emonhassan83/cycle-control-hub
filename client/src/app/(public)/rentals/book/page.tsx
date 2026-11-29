import type { Metadata } from "next";
import { Bike } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { ISO_RE } from "@/components/rentals/dates";
import { BookingFlow } from "@/components/rentals/BookingFlow";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { api } from "@/lib/api/client";
import { getRentalOfferById, getRentalOffersForModel } from "@/lib/data/catalog";
import { requireUser } from "@/lib/session";
import type { InsuranceTier } from "@/types";

export const metadata: Metadata = {
  title: "Book your rental",
  description: "Reserve your motorcycle in three steps: trip, protection and payment.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

interface Profile {
  name: string;
  email: string;
  dateOfBirth?: string | null;
  licence?: { number?: string; state?: string; verifiedAt?: string | null } | null;
}

export default async function BookRentalPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (v === undefined ? [] : [[k, Array.isArray(v) ? v[0] : v] as [string, string]])),
  ).toString();
  const returnTo = `/rentals/book${qs ? `?${qs}` : ""}`;
  await requireUser(returnTo);

  const picked = await getRentalOfferById(one(sp.offer));

  const body = picked ? (
    await (async () => {
      const [listed, profile] = await Promise.all([getRentalOffersForModel(picked.model.id), api<Profile>("/me/profile")]);
      // The picked offer always leads, even if the cached search list doesn't include it yet.
      const offers = [{ offer: picked.offer, branch: picked.branch }, ...listed.filter((o) => o.offer.id !== picked.offer.id)];
      const start = ISO_RE.test(one(sp.start)) ? one(sp.start) : "";
      const end = ISO_RE.test(one(sp.end)) && one(sp.end) > start ? one(sp.end) : "";
      const insurance: InsuranceTier = one(sp.insurance) === "premium" ? "premium" : "basic";
      const addons = one(sp.addons).split(",").filter(Boolean);
      return (
        <BookingFlow
          key={picked.offer.id}
          model={picked.model}
          offers={offers}
          insuranceOptions={picked.insuranceOptions}
          addOns={picked.addOns}
          pickupTimes={picked.pickupTimes}
          rider={{
            name: profile.name,
            email: profile.email,
            dateOfBirth: profile.dateOfBirth ?? "",
            licenceNumber: profile.licence?.number ?? "",
            licenceState: profile.licence?.state ?? "",
            licenceVerified: Boolean(profile.licence?.verifiedAt),
          }}
          initial={{ offerId: picked.offer.id, start: start && end ? start : "", end: start && end ? end : "", insurance, addons }}
        />
      );
    })()
  ) : (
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
