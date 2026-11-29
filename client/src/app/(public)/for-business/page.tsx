import type { Metadata } from "next";
import { BarChart3, Bike, Building2, CreditCard, Package, ShoppingBag, Wrench } from "lucide-react";
import { BusinessApplication } from "@/components/checkout/BusinessApplication";
import { FaqList, type Faq } from "@/components/checkout/FaqList";
import { PlanCards } from "@/components/checkout/PlanCards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import { getBusinessPlans } from "@/lib/data/account";
import { getSession } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = {
  title: "For business",
  description: "List your fleet on CycleHub: rentals, sales, parts, maintenance and Stripe Connect payouts for motorcycle businesses.",
};

const values = [
  { icon: Bike, title: "Rentals", text: "Publish your fleet, set rates and let riders book online with deposits handled for you." },
  { icon: ShoppingBag, title: "Bike sales", text: "List new and pre-owned bikes with rich media and enquiry tracking." },
  { icon: Package, title: "Parts and gear", text: "A fitment-aware storefront and inventory, per branch." },
  { icon: Wrench, title: "Maintenance", text: "Work orders, mechanic assignment and customer reminders." },
  { icon: CreditCard, title: "Stripe Connect payouts", text: "Earnings are paid straight to your bank account through Stripe Connect." },
  { icon: Building2, title: "Multi-branch", text: "Run several locations with separate stock, staff and schedules." },
  { icon: BarChart3, title: "Analytics", text: "Fleet utilisation, revenue and stock insights in one dashboard." },
];

const steps = [
  ["Apply", "Tell us about your business and fleet."],
  ["Approval", "The CycleHub team reviews your application."],
  ["Connect Stripe", "Complete Stripe Connect onboarding to receive payouts."],
  ["List your fleet", "Add branches, bikes and products, then go live."],
];

const faqs: Faq[] = [
  { q: "How long does approval take?", a: "Most applications are reviewed within 2 business days. We may ask for proof of business registration and insurance." },
  { q: "When do I get paid?", a: "Payouts are sent through Stripe Connect to your bank account on a rolling schedule after each completed rental or order, minus the platform commission." },
  { q: "Can I change plans later?", a: "Yes. Upgrade or downgrade at any time. Changes apply from your next billing period." },
  { q: "Who handles customer licence checks and deposits?", a: "CycleHub verifies licences at pickup with your staff and places security deposit holds for you. Deposits are released after a clean return." },
  { q: "Is there a contract?", a: "Monthly plans cancel any time. Yearly plans are billed upfront at a discount through Stripe Billing." },
];

export default async function ForBusinessPage() {
  const [plans, session] = await Promise.all([getBusinessPlans(), getSession()]);
  // The commission rate is declared in each plan's feature list ("10% platform commission").
  const commission = plans.map((p) => {
    const m = p.features.find((f) => /commission/i.test(f))?.match(/(\d+)%/);
    return { name: p.name, rate: m ? Number(m[1]) : null };
  });
  const sample = 1000;

  return (
    <>
      <PageIntro
        size="lg"
        eyebrow="CycleHub for business"
        title={<>Put your fleet <span className="text-brass">on the map</span></>}
        description="Rentals, sales, parts and service on one platform, with payouts straight to your bank."
        mediaKey="scene-desert"
        crumbs={[{ label: "For business" }]}
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="#apply" size="lg">Apply now</ButtonLink>
          <ButtonLink href="#plans" size="lg" variant="outline-light">See plans</ButtonLink>
        </div>
      </PageIntro>

      <section className="py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Everything in one place" title="Built for motorcycle businesses" />
          </Reveal>
          <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} as="li" delay={Math.min(i, 5) * 0.05}>
                <div className="h-full rounded-md border border-line bg-white p-6">
                  <v.icon className="h-6 w-6 text-brass-strong" aria-hidden="true" />
                  <h3 className="mt-4 font-semibold">{v.title}</h3>
                  <p className="mt-1 text-sm text-muted">{v.text}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-bone py-20 lg:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow mb-3 text-brass-strong">How commission works</p>
            <h2 className="display text-4xl sm:text-5xl">You grow, our cut shrinks</h2>
            <p className="mt-4 max-w-lg text-muted">
              CycleHub charges a platform commission on completed transactions. The higher your plan, the lower the rate. Stripe processing fees are separate.
            </p>
            <p className="mt-4 text-xs text-muted">Illustrative only. Final terms are set in your partner agreement.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="overflow-x-auto rounded-md border border-line bg-white" data-lenis-prevent>
              <table className="w-full min-w-[420px] text-left text-sm">
                <caption className="border-b border-line p-4 text-left text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                  Example: {formatPrice(sample)} rental booking
                </caption>
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.08em] text-muted">
                    <th scope="col" className="p-4">Plan</th>
                    <th scope="col" className="p-4">Commission</th>
                    <th scope="col" className="p-4 text-right">You receive</th>
                  </tr>
                </thead>
                <tbody>
                  {commission.map((c) => (
                    <tr key={c.name} className="border-b border-line last:border-0">
                      <th scope="row" className="p-4 font-semibold">{c.name}</th>
                      <td className="tabular p-4">{c.rate ? `${c.rate}% (${formatPrice((sample * c.rate) / 100)})` : "Custom"}</td>
                      <td className="tabular p-4 text-right font-bold">{c.rate ? formatPrice(sample - (sample * c.rate) / 100) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="plans" className="scroll-mt-24 py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading align="center" eyebrow="Business plans" title="Choose how you grow" />
          </Reveal>
          <div className="mt-10">
            <PlanCards plans={plans} ctaHref="#apply" ctaLabel="Apply" note="Plans are billed through Stripe Billing once your application is approved." />
          </div>
        </div>
      </section>

      <section className="grain bg-asphalt py-20 text-white lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading tone="dark" eyebrow="Onboarding" title="Live in four steps" />
          </Reveal>
          <ol className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-4">
            {steps.map(([t, d], i) => (
              <Reveal key={t} as="li" delay={i * 0.08}>
                <div className="h-full rounded-md border border-white/10 bg-white/5 p-6">
                  <span className="display text-5xl text-brass">{i + 1}</span>
                  <h3 className="mt-3 font-semibold">{t}</h3>
                  <p className="mt-1 text-sm text-white/70">{d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section id="apply" className="scroll-mt-24 py-20 lg:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <p className="eyebrow mb-3 text-brass-strong">Apply</p>
            <h2 className="display text-4xl sm:text-5xl">Tell us about your business</h2>
            <p className="mt-4 text-muted">It takes about two minutes. We&apos;ll get back to you within two business days.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <BusinessApplication plans={plans} user={session ? { name: session.name, email: session.email, role: session.role } : null} />
          </Reveal>
        </div>
      </section>

      <section className="bg-bone py-20 lg:py-24">
        <div className="container-page max-w-3xl">
          <Reveal>
            <SectionHeading eyebrow="FAQ" title="Partner questions" />
            <div className="mt-8">
              <FaqList items={faqs} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
