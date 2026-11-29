import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { HelpCentre, type FaqGroup } from "@/components/checkout/HelpCentre";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeading } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Help centre",
  description: "Answers about rentals, orders and shipping, returns, service, your account and business partnerships.",
};

const groups: FaqGroup[] = [
  {
    id: "rentals",
    title: "Rentals",
    items: [
      { q: "What do I need to rent a motorcycle?", a: "You must be at least 21, hold a valid motorcycle licence (verified at pickup), and have a card for the security deposit hold." },
      { q: "How does the security deposit work?", a: "We place an authorisation hold on your card at pickup. It is released after the bike is returned and inspected, usually within a few days." },
      { q: "How many miles are included?", a: "250 miles per day are included. Additional miles are $0.35 each." },
      { q: "Can I drop the bike off somewhere else?", a: "Rentals are round-trip only. Return the bike to the branch where you picked it up." },
      { q: "What is your cancellation policy?", a: "Cancel free up to 72 hours before pickup. After that, the first day's rental is non-refundable. See the full rental policy for details." },
      { q: "What is the difference between Basic and Premium protection?", a: "Premium has a lower deductible and wider cover, including tires, mirrors and levers. Compare both when you book." },
    ],
  },
  {
    id: "orders",
    title: "Orders and shipping",
    items: [
      { q: "How much is shipping?", a: "Shipping is $12.50, and free on parts and gear orders of $99 or more. Pickup at a branch is always free." },
      { q: "How long does delivery take?", a: "Most orders leave within 1 business day and arrive in 3–5 business days." },
      { q: "Can I pick up my order at a branch?", a: "Yes, for parts and gear. Choose a branch at checkout and we'll email you when it's ready, usually within 2 hours." },
      { q: "How do I track my order?", a: "Open Order tracking in your account for status updates and carrier details." },
      { q: "How do I know a part fits my bike?", a: "Add your bike to My Garage or use the bike selector. We only show parts confirmed to fit." },
    ],
  },
  {
    id: "returns",
    title: "Returns",
    items: [
      { q: "What is your return window?", a: "Unused items in original packaging can be returned within 30 days for a refund to the original payment method." },
      { q: "Are there items I can't return?", a: "Opened helmets, installed tires and electrical parts can't be returned unless faulty." },
      { q: "How long do refunds take?", a: "Refunds are issued within 5 business days of us receiving the return, and appear on your statement shortly after." },
    ],
  },
  {
    id: "service",
    title: "Service",
    items: [
      { q: "How do I book a service?", a: "Use the Book a service page to choose services, a branch and a time slot. A mechanic confirms the final quote after inspection." },
      { q: "Do I pay when I book?", a: "No. You pay in branch after the work is done." },
      { q: "Will I get maintenance reminders?", a: "Yes. Save your bike to My Garage and we'll remind you when services are due." },
    ],
  },
  {
    id: "account",
    title: "Account",
    items: [
      { q: "Do I need an account to check out?", a: "No, guest checkout is available. An account lets you track orders, save bikes and earn loyalty points." },
      { q: "How do I reset my password?", a: "Use Forgot password on the sign-in page and we'll email you a reset link." },
      { q: "How do I cancel my membership?", a: "Open your account and choose Membership. Benefits continue until the end of your paid period." },
    ],
  },
  {
    id: "business",
    title: "For business",
    items: [
      { q: "How do I list my fleet?", a: "Apply on the For business page. After approval and Stripe Connect onboarding you can add branches, bikes and products." },
      { q: "What commission does CycleHub charge?", a: "Commission depends on your plan: 10% on Starter, 8% on Pro and 6% on Enterprise." },
      { q: "When do I receive payouts?", a: "Payouts are sent through Stripe Connect after each completed rental or order." },
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <PageIntro eyebrow="Help centre" title="How can we help?" description="Search our answers, or reach the team directly." crumbs={[{ label: "Help" }]} />

      <section className="py-16 lg:py-20">
        <div className="container-page">
          <HelpCentre groups={groups} />
        </div>
      </section>

      <section className="bg-bone py-16 lg:py-20">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Still stuck?" title="Talk to a human" />
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { icon: Phone, title: "Call us", text: "Daily 8:00–18:00 MT", link: "(303) 555-0142", href: "tel:3035550142" },
              { icon: Mail, title: "Email", text: "We reply within one business day", link: "support@cyclehub.example", href: "mailto:support@cyclehub.example" },
              { icon: MapPin, title: "Visit a branch", text: "Walk in and speak to the team", link: "Find a location", href: "/locations" },
            ].map((c, i) => (
              <Reveal key={c.title} as="li" delay={i * 0.07}>
                <div className="h-full rounded-md border border-line bg-white p-6">
                  <c.icon className="h-6 w-6 text-brass-strong" aria-hidden="true" />
                  <h3 className="mt-3 font-semibold">{c.title}</h3>
                  <p className="text-sm text-muted">{c.text}</p>
                  <Link href={c.href} className="mt-3 inline-block text-sm font-semibold text-brass-strong hover:underline">{c.link}</Link>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
