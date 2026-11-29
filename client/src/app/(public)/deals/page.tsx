import type { Metadata } from "next";
import { ArrowRight, Crown, Wrench } from "lucide-react";
import { ProductCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import { getBrands, getDeals, getPlans } from "@/lib/data/catalog";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Deals",
  description: "Limited-time savings on motorcycle parts, gear and accessories, plus member perks and service specials.",
};

export default async function DealsPage() {
  const [deals, brands, plans] = await Promise.all([getDeals(), getBrands(), getPlans("customer")]);
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const memberPlan = plans.find((p) => p.highlighted) ?? plans[0];

  const ranked = deals
    .map((p) => ({ p, pct: Math.round((1 - p.price / p.compareAtPrice!) * 100), off: p.compareAtPrice! - p.price }))
    .sort((a, b) => b.pct - a.pct);

  return (
    <>
      <PageIntro
        eyebrow="Deals"
        title="Ride more, pay less"
        description="Genuine savings on parts, gear and accessories, ranked by biggest discount."
        crumbs={[{ label: "Deals" }]}
        size="md"
      />

      <section className="py-14 lg:py-20">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow={`${ranked.length} deals`}
              title="Biggest savings first"
              action={<ButtonLink href="/parts" variant="outline">All parts &amp; gear <ArrowRight className="h-4 w-4" /></ButtonLink>}
            />
          </Reveal>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {ranked.map(({ p, pct, off }, i) => (
              <li key={p.id} className="min-w-0">
                <Reveal delay={Math.min(i, 3) * 0.06} className="h-full">
                  <div className="flex h-full flex-col">
                    <p className="rounded-t-md bg-signal px-3 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                      Save {pct}% · {formatPrice(off)} off
                    </p>
                    <ProductCard product={p} brand={brandMap.get(p.brandId)} className="flex-1 rounded-t-none border-t-0" />
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
          {ranked.length === 0 && <p className="mt-10 text-center text-muted">No deals right now. Check back soon.</p>}
        </div>
      </section>

      <section className="bg-bone py-14 lg:py-20">
        <div className="container-page grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Reveal>
            <div className="grain relative h-full overflow-hidden rounded-md bg-asphalt p-8 text-white sm:p-10">
              <Crown className="h-7 w-7 text-brass" aria-hidden="true" />
              <p className="eyebrow mt-5 text-brass">Membership</p>
              <h2 className="display mt-2 text-4xl sm:text-5xl">{memberPlan ? `${memberPlan.name} members save more` : "Members save more"}</h2>
              <p className="mt-4 max-w-md text-white/75">
                {memberPlan?.tagline ?? "Up to 15% off rentals, early access to deals and priority service."}
                {memberPlan && <> From {formatPrice(memberPlan.priceMonthly)}/month.</>}
              </p>
              <ButtonLink href="/membership" className="mt-6">See membership <ArrowRight className="h-4 w-4" /></ButtonLink>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="relative h-full overflow-hidden rounded-md border border-brass bg-brass-soft p-8 sm:p-10">
              <Wrench className="h-7 w-7 text-brass-strong" aria-hidden="true" />
              <p className="eyebrow mt-5 text-brass-strong">Service special</p>
              <h2 className="display mt-2 text-4xl sm:text-5xl">20% off major service</h2>
              <p className="mt-4 max-w-md text-ink/75">
                Winter is the best time to get your bike ready. Book a major service this season and we&apos;ll take 20% off labour.
              </p>
              <ButtonLink href="/service" variant="ink" className="mt-6">Book service <ArrowRight className="h-4 w-4" /></ButtonLink>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
