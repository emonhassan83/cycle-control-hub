import type { Metadata } from "next";
import { Check, Minus, Sparkles } from "lucide-react";
import { FaqList, type Faq } from "@/components/checkout/FaqList";
import { PlanCards } from "@/components/checkout/PlanCards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import { getCustomerPlans, getSubscription } from "@/lib/data/account";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Membership",
  description: "Rider, Rider+ and Road Club: rental discounts, free shipping, loyalty points and priority service.",
};

type Cell = boolean | string;
// One value per plan, in the order returned by getPlans("customer"): Rider, Rider+, Road Club.
const matrix: { feature: string; values: [Cell, Cell, Cell] }[] = [
  { feature: "My Garage and fitment-matched parts", values: [true, true, true] },
  { feature: "Order and rental tracking", values: [true, true, true] },
  { feature: "Maintenance reminders", values: [true, true, true] },
  { feature: "Rental discount", values: [false, "10%", "15%"] },
  { feature: "Free shipping on parts", values: [false, true, true] },
  { feature: "Loyalty points", values: ["1×", "2×", "2×"] },
  { feature: "Free rental add-on per trip", values: [false, true, true] },
  { feature: "Premium insurance at basic price", values: [false, false, true] },
  { feature: "Priority service booking", values: [false, false, true] },
  { feature: "Members-only experiences", values: [false, false, true] },
];

const faqs: Faq[] = [
  { q: "Can I cancel anytime?", a: "Yes. Cancel from your account and your benefits continue until the end of the billing period you already paid for." },
  { q: "How do loyalty points work?", a: "Earn points on rentals, parts, gear and services. Rider+ and Road Club members earn double points. Redeem points as credit at checkout." },
  { q: "Does the rental discount stack with promo codes?", a: "Member rates apply automatically. Promo codes apply to products and don't stack with other promo codes." },
  { q: "Can I switch between monthly and yearly?", a: "Yes. Yearly billing saves about two months. You can switch at your next renewal." },
  { q: "How is billing handled?", a: "Memberships are billed through Stripe Billing, securely and on your schedule. In this preview nothing is charged." },
];

export default async function MembershipPage() {
  const session = await getSession();
  const plans = await getCustomerPlans();
  const current = session?.role === "customer" ? await getSubscription().catch(() => null) : null;
  return (
    <>
      <PageIntro
        eyebrow="Membership"
        title={<>Ride more. <span className="text-brass">Pay less.</span></>}
        description="Pick the plan that matches how often you ride. Upgrade or cancel whenever you like."
        mediaKey="scene-mountains"
        crumbs={[{ label: "Membership" }]}
      />

      <section className="py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <PlanCards plans={plans} ctaHref={session ? "/account/membership" : "/register"} ctaLabel="Choose plan" checkout={session?.role === "customer"} currentCode={current?.subscription?.planCode} note="Billed securely through Stripe Billing. In test mode no real card is charged." />
          </Reveal>
        </div>
      </section>

      <section className="bg-bone py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Compare" title="Every perk, side by side" />
          </Reveal>
          <Reveal delay={0.08}>
            <div className="mt-10 overflow-x-auto rounded-md border border-line bg-white" data-lenis-prevent>
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <caption className="sr-only">Membership plan comparison</caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="p-4 text-xs font-semibold uppercase tracking-[0.1em] text-muted">Feature</th>
                    {plans.map((p) => (
                      <th key={p.id} scope="col" className={`p-4 text-center font-bold ${p.highlighted ? "bg-brass-soft" : ""}`}>{p.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((r) => (
                    <tr key={r.feature} className="border-b border-line last:border-0">
                      <th scope="row" className="p-4 font-medium">{r.feature}</th>
                      {r.values.map((v, i) => (
                        <td key={i} className={`p-4 text-center ${plans[i]?.highlighted ? "bg-brass-soft/40" : ""}`}>
                          {v === true ? (
                            <>
                              <Check className="mx-auto h-4 w-4 text-trail" aria-hidden="true" />
                              <span className="sr-only">Included</span>
                            </>
                          ) : v === false ? (
                            <>
                              <Minus className="mx-auto h-4 w-4 text-muted/50" aria-hidden="true" />
                              <span className="sr-only">Not included</span>
                            </>
                          ) : (
                            <span className="tabular font-semibold">{v}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="py-20 lg:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <p className="eyebrow mb-3 text-brass-strong">Loyalty points</p>
            <h2 className="display text-4xl sm:text-5xl">Every ride earns something back</h2>
            <p className="mt-4 max-w-lg text-muted">
              Earn points on rentals, parts, gear and service visits. Rider+ and Road Club members earn double. Points turn into credit at checkout.
            </p>
            <ButtonLink href="/register" className="mt-6">Start earning</ButtonLink>
          </Reveal>
          <Reveal delay={0.1}>
            <ol className="space-y-4">
              {[
                ["Ride and shop", "Collect points on every order, rental and service."],
                ["Level up", "Members earn 2× points on everything."],
                ["Redeem", "Use points as credit toward your next rental or order."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-md border border-line bg-white p-5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brass text-sm font-bold text-ink">{i + 1}</span>
                  <div>
                    <p className="flex items-center gap-2 font-semibold">{t}{i === 1 && <Sparkles className="h-4 w-4 text-brass-strong" aria-hidden="true" />}</p>
                    <p className="text-sm text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="bg-bone py-20 lg:py-24">
        <div className="container-page max-w-3xl">
          <Reveal>
            <SectionHeading eyebrow="FAQ" title="Membership questions" />
            <div className="mt-8">
              <FaqList items={faqs} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
