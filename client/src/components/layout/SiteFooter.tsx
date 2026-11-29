import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Logo } from "./Logo";
import { NewsletterForm } from "./NewsletterForm";

const columns = [
  {
    title: "Ride",
    links: [
      { label: "Motorcycle rentals", href: "/rentals" },
      { label: "Guided experiences", href: "/experiences" },
      { label: "Locations", href: "/locations" },
      { label: "Membership", href: "/membership" },
    ],
  },
  {
    title: "Shop",
    links: [
      { label: "New & used bikes", href: "/motorcycles" },
      { label: "Parts", href: "/parts" },
      { label: "Riding gear", href: "/parts?group=gear" },
      { label: "Deals", href: "/deals" },
      { label: "Compare bikes", href: "/compare" },
    ],
  },
  {
    title: "Service",
    links: [
      { label: "Book a service", href: "/service" },
      { label: "My Garage", href: "/account/garage" },
      { label: "Order tracking", href: "/account/orders" },
      { label: "Help center", href: "/help" },
    ],
  },
  {
    title: "Business",
    links: [
      { label: "List your fleet", href: "/for-business" },
      { label: "Business plans", href: "/for-business#plans" },
      { label: "Partner sign in", href: "/login" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-asphalt text-white">
      <div className="container-page grid grid-cols-1 gap-12 border-b border-white/10 py-16 lg:grid-cols-[1.2fr_2fr]">
        <div>
          <Logo tone="light" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">{siteConfig.description}</p>
          <div className="mt-8">
            <p className="eyebrow mb-3 text-brass">Ride notes</p>
            <p className="mb-4 text-sm text-white/70">Route ideas, new arrivals and member-only deals. Twice a month.</p>
            <NewsletterForm />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="eyebrow mb-4 text-white/50">{col.title}</p>
              <ul className="space-y-3 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-white/80 transition-colors hover:text-brass">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="container-page flex flex-col gap-4 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} CycleHub. All rights reserved.</p>
        <div className="flex flex-wrap gap-5">
          <Link href="/legal/terms" className="hover:text-white">Terms</Link>
          <Link href="/legal/privacy" className="hover:text-white">Privacy</Link>
          <Link href="/legal/rental-policy" className="hover:text-white">Rental policy</Link>
          <span>{siteConfig.supportPhone}</span>
        </div>
      </div>
    </footer>
  );
}
