import type { Metadata } from "next";
import { CalendarCheck, CheckCircle2, Mail, PackageCheck } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const ref = order && /^CH-O-\d{3,6}$/.test(order) ? order : "CH-O-0000";

  const steps = [
    { icon: Mail, title: "Confirmation email", text: "A receipt and order details are on their way to your inbox." },
    { icon: PackageCheck, title: "We prepare your order", text: "Shipping orders leave within 1 business day. Pickups are ready within 2 hours." },
    { icon: CalendarCheck, title: "Track it anytime", text: "Follow status, tracking and pickup details from your account." },
  ];

  return (
    <>
      <PageIntro size="sm" eyebrow="Order confirmed" title="Thank you, rider" />
      <section className="py-14 lg:py-20">
        <div className="container-page max-w-3xl">
          <Reveal>
            <div className="rounded-md border border-line bg-white p-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-trail" aria-hidden="true" />
              <h2 className="display mt-4 text-4xl">Your order is placed</h2>
              <p className="mt-2 text-muted">Order reference</p>
              <p className="tabular mt-1 text-3xl font-bold tracking-wide" aria-label={`Order reference ${ref}`}>{ref}</p>
              <p className="mx-auto mt-4 max-w-md text-sm text-muted">
                This is a Phase 1 demo order, so no payment was taken. Real payments go through Stripe Checkout from Phase 3.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/account/orders">View my orders</ButtonLink>
                <ButtonLink href="/parts" variant="outline">Keep shopping</ButtonLink>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="eyebrow mb-4 mt-12 text-brass-strong">What happens next</h2>
            <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="rounded-md border border-line bg-white p-5">
                  <s.icon className="h-5 w-5 text-brass-strong" aria-hidden="true" />
                  <p className="mt-3 font-semibold">{i + 1}. {s.title}</p>
                  <p className="mt-1 text-sm text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>
    </>
  );
}
