import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";

interface Section {
  h: string;
  p: string[];
}

interface Doc {
  title: string;
  summary: string;
  sections: Section[];
}

const docs: Record<string, Doc> = {
  terms: {
    title: "Terms of service",
    summary: "The rules for using CycleHub's website, marketplace and services.",
    sections: [
      { h: "1. Acceptance", p: ["By using CycleHub you agree to these terms. If you do not agree, please do not use the service."] },
      { h: "2. Accounts", p: ["You are responsible for the accuracy of your account details and for activity under your account. Guest checkout is available for purchases."] },
      { h: "3. Marketplace and partners", p: ["Rentals, bike sales, parts and services may be provided by independent partner businesses. CycleHub facilitates the transaction and payment."] },
      { h: "4. Payments", p: ["Payments are processed by Stripe. CycleHub does not store card details. Prices are in USD and may exclude applicable taxes and shipping."] },
      { h: "5. Orders and returns", p: ["Returns are accepted within 30 days for unused items in original packaging, subject to the exceptions listed in our help centre."] },
      { h: "6. Liability", p: ["To the extent permitted by law, CycleHub is not liable for indirect or consequential loss arising from use of the service."] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    summary: "What personal data we collect, why, and the choices you have.",
    sections: [
      { h: "1. Data we collect", p: ["Account details, contact information, licence verification status, order and rental history, and your saved bikes."] },
      { h: "2. How we use it", p: ["To provide bookings and orders, verify eligibility to rent, send service reminders, prevent fraud and improve the service."] },
      { h: "3. Sharing", p: ["We share data with partner businesses fulfilling your order or rental, and with processors such as Stripe. We do not sell personal data."] },
      { h: "4. Retention", p: ["We keep data only as long as needed for the purposes above and to meet legal obligations."] },
      { h: "5. Your rights", p: ["You can request access, correction or deletion of your data by contacting support."] },
      { h: "6. Cookies", p: ["We use essential cookies for sign-in and cart state, and optional analytics cookies where you consent."] },
    ],
  },
  "rental-policy": {
    title: "Rental policy",
    summary: "Eligibility, deposits, protection, mileage and cancellation for motorcycle rentals.",
    sections: [
      { h: "1. Eligibility", p: ["Renters must be at least 21 years old.", "A valid motorcycle licence is required and is verified in person at pickup. Without it, the rental cannot proceed."] },
      { h: "2. Security deposit", p: ["A security deposit is held as an authorisation on your card at pickup. It is released after the motorcycle is returned and inspected, less any charges for damage, fines or fees."] },
      { h: "3. Protection", p: ["Basic protection is included with a higher deductible. Premium protection reduces your deductible and widens cover. Neither covers riding under the influence, off-road use, or violation of this policy."] },
      { h: "4. Mileage", p: ["250 miles per day are included. Miles beyond that are charged at $0.35 per mile."] },
      { h: "5. Round-trip only", p: ["Rentals are round-trip only. The motorcycle must be returned to the branch where it was picked up, on time and with the agreed fuel level."] },
      { h: "6. Cancellation", p: ["Free cancellation up to 72 hours before pickup. Later cancellations or no-shows forfeit the first day's rental."] },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(docs).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = docs[slug];
  return doc ? { title: doc.title, description: doc.summary } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = Object.hasOwn(docs, slug) ? docs[slug] : undefined;
  if (!doc) notFound();

  return (
    <>
      <PageIntro size="sm" eyebrow="Legal" title={doc.title} description={doc.summary} crumbs={[{ label: "Legal" }, { label: doc.title }]} />
      <section className="py-14 lg:py-20">
        <div className="container-page grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="Legal documents" className="lg:sticky lg:top-28 lg:self-start">
            <ul className="flex flex-wrap gap-2 lg:flex-col">
              {Object.entries(docs).map(([s, d]) => (
                <li key={s}>
                  <Link
                    href={`/legal/${s}`}
                    aria-current={s === slug ? "page" : undefined}
                    className={`block rounded-sm px-3 py-2 text-sm font-semibold ${s === slug ? "bg-ink text-white" : "text-muted hover:bg-bone hover:text-ink"}`}
                  >
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <article className="min-w-0 max-w-3xl">
            <div role="note" className="mb-8 flex gap-3 rounded-md border border-caution bg-caution-soft p-4 text-sm text-[#8a520f]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-semibold">Placeholder — to be replaced with reviewed legal text before launch.</p>
            </div>
            <p className="text-sm text-muted">Last updated: November 28, 2026</p>
            {doc.sections.map((s) => (
              <section key={s.h} className="mt-8">
                <h2 className="display text-3xl">{s.h}</h2>
                {s.p.map((t) => (
                  <p key={t} className="mt-3 leading-relaxed text-muted">{t}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </section>
    </>
  );
}
