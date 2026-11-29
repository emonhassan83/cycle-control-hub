import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CarFront, KeyRound, ShieldCheck } from "lucide-react";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { dollars, toOrder } from "@/lib/api/mappers";
import { getDashboard, getSubscription } from "@/lib/data/account";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

export default async function AccountOverviewPage() {
  const user = await requireRole("customer", "/account");
  const [dash, sub] = await Promise.all([getDashboard(), getSubscription()]);

  const next = dash.nextBooking as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  const recent = ((dash.recentOrders ?? []) as Record<string, unknown>[]).map(toOrder);
  const due = (dash.garageDueForService ?? []) as { id: string; nickname: string; make: string; model: string; milesRemaining: number }[];

  const links = [
    { href: "/account/rentals", label: "My rentals" },
    { href: "/account/garage", label: "My Garage" },
    { href: "/account/service", label: "Service" },
    { href: "/account/wishlist", label: "Wishlist" },
    { href: "/account/billing", label: "Billing" },
    { href: "/account/profile", label: "Profile" },
  ];

  return (
    <>
      <PageHeader title={`Welcome back, ${user.name.split(" ")[0]}`} description="Your rentals, orders and garage in one place." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Next rental" className="lg:col-span-2" action={<Link href="/account/rentals" className="text-xs font-semibold hover:text-brass-strong">All rentals</Link>}>
          {next ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-lg font-bold">
                  {next.vehicle} <StatusTag status={next.status} />
                </p>
                <p className="text-sm text-muted">
                  {formatDate(next.start)} to {formatDate(next.end)} · {next.branch?.name}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {next.reference} · {formatPrice(dollars(next.pricing?.total))}
                </p>
              </div>
              <Link href={`/account/rentals/${next.reference}`} className={buttonClass({ variant: "brass" })}>
                <KeyRound className="h-4 w-4" aria-hidden="true" /> Details
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted">No upcoming rentals.</p>
              <Link href="/rentals" className={buttonClass({ variant: "brass" })}>Find a bike</Link>
            </div>
          )}
        </Panel>

        <Panel title="Membership">
          <p className="flex items-center gap-2 text-lg font-bold">
            <ShieldCheck className="h-5 w-5 text-brass-strong" aria-hidden="true" /> {sub.plan?.name ?? "Rider"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {sub.subscription ? `${sub.subscription.status} · renews ${formatDate(sub.subscription.currentPeriodEnd)}` : "Free plan"}
          </p>
          <p className="mt-3 text-xs text-muted">{dash.unreadNotifications ?? 0} unread notification{dash.unreadNotifications === 1 ? "" : "s"}</p>
          <Link href="/account/membership" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold hover:text-brass-strong">
            Manage <ArrowRight className="h-3 w-3" />
          </Link>
        </Panel>

        <Panel title="Recent orders" className="lg:col-span-2" action={<Link href="/account/orders" className="text-xs font-semibold hover:text-brass-strong">All orders</Link>}>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/account/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-brass-strong">
                    <span>
                      <span className="font-semibold">{o.number}</span>
                      <span className="block text-xs text-muted">
                        {formatDate(o.createdAt)} · {o.items.length} item{o.items.length === 1 ? "" : "s"} · {formatPrice(o.total, { cents: true })}
                      </span>
                    </span>
                    <StatusTag status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Garage" action={<Link href="/account/garage" className="text-xs font-semibold hover:text-brass-strong">Open</Link>}>
          {due.length === 0 ? (
            <p className="text-sm text-muted">No bikes due for service.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {due.map((g) => (
                <li key={g.id} className="flex items-center gap-2">
                  <CarFront className="h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">{g.nickname}</span> · {g.milesRemaining > 0 ? `service in ${g.milesRemaining.toLocaleString()} mi` : "service due now"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-md border border-line bg-white px-4 py-3 text-center text-sm font-semibold hover:border-brass">
            {l.label}
          </Link>
        ))}
      </div>
    </>
  );
}
