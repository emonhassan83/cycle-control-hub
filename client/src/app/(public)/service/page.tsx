import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, Clock, ShieldCheck, Wrench, Camera, BadgeCheck } from "lucide-react";
import { ServiceBooking } from "@/components/checkout/ServiceBooking";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import { getMyGarage, getPublicBranches, getPublicServices } from "@/lib/data/account";
import { getSession } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Book a service",
  description: "Maintenance, tires, brakes, diagnostics and inspections by certified mechanics. Book online in minutes.",
};

const why = [
  { icon: BadgeCheck, title: "Certified mechanics", text: "Factory-trained technicians who ride what they fix." },
  { icon: Camera, title: "Photo inspection reports", text: "Every job comes with a digital checklist and photos." },
  { icon: Wrench, title: "Fitment-checked parts", text: "OEM or quality aftermarket, matched to your exact bike." },
  { icon: ShieldCheck, title: "12-month workmanship warranty", text: "If our work isn't right, we put it right." },
];

export default async function ServicePage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [{ service }, offerings, branches, session] = await Promise.all([searchParams, getPublicServices(), getPublicBranches(), getSession()]);
  const garage = session ? await getMyGarage().catch(() => []) : [];
  // The same service is offered by several businesses; the menu shows each name once.
  const services = offerings.filter((s, i) => offerings.findIndex((x) => x.name === s.name) === i);
  const preselect = services.find((s) => s.name === service)?.name;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageIntro
        eyebrow="Service & maintenance"
        title={<>Keep it <span className="text-brass">running right</span></>}
        description="From a quick oil change to a full major service. Pick your services, a branch and a time that suits you."
        mediaKey="scene-workshop"
        crumbs={[{ label: "Service" }]}
      >
        <ButtonLink href="#book" size="lg">Book a service</ButtonLink>
      </PageIntro>

      <section className="py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Service menu" title="What we do" description="Transparent starting prices. We confirm a final quote after inspection, before any work begins." />
          </Reveal>
          <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s, i) => (
              <Reveal key={s.id} as="li" delay={Math.min(i, 5) * 0.06}>
                <div className="flex h-full flex-col rounded-md border border-line bg-white p-6">
                  <h3 className="display text-3xl">{s.name}</h3>
                  <p className="mt-2 flex-1 text-sm text-muted">{s.description}</p>
                  <dl className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <div className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" /><dt className="sr-only">Duration</dt><dd>~{s.durationHours} h</dd></div>
                    {s.interval && <div><dt className="sr-only">Interval</dt><dd>{s.interval}</dd></div>}
                  </dl>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                    <p className="tabular"><span className="text-xs text-muted">from </span><span className="text-xl font-bold">{formatPrice(s.priceFrom)}</span></p>
                    <Link href={`/service?service=${encodeURIComponent(s.name)}#book`} className="text-xs font-bold uppercase tracking-[0.12em] text-brass-strong hover:underline">Book</Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section id="book" className="scroll-mt-24 bg-bone py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Book online" title="Reserve your slot" />
          </Reveal>
          <div className="mt-10">
            <ServiceBooking
              key={preselect ?? "none"}
              services={offerings}
              branches={branches}
              garage={garage.map((g) => ({ id: g.id, label: `${g.nickname} · ${g.year} ${g.make} ${g.model}`, mileage: g.mileage }))}
              signedIn={!!session}
              preselect={preselect}
              today={today}
            />
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Why service with us" title="Workshop standards" />
          </Reveal>
          <ul className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {why.map((w, i) => (
              <Reveal key={w.title} as="li" delay={i * 0.07}>
                <w.icon className="h-6 w-6 text-brass-strong" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{w.title}</h3>
                <p className="mt-1 text-sm text-muted">{w.text}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="grain relative overflow-hidden bg-asphalt py-16 text-white">
        <div className="container-page relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <BellRing className="h-7 w-7 text-brass" aria-hidden="true" />
            <h2 className="display mt-3 text-4xl sm:text-5xl">Never miss a service again</h2>
            <p className="mt-3 text-white/70">Save your bike to My Garage and we&apos;ll remind you when oil, chain, tires and inspections are due, based on your mileage.</p>
          </div>
          <ButtonLink href="/account/garage" size="lg">Set up My Garage</ButtonLink>
        </div>
      </section>
    </>
  );
}
