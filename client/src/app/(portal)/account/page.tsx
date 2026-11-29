import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, CarFront, KeyRound, ShieldCheck } from "lucide-react";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { getPlans } from "@/lib/data/catalog";
import { getBookings, getGarage, getOrders, lookups } from "@/lib/data/ops";
import { getLoyaltyEntries, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

export default async function AccountOverviewPage() {
  const user = await requireRole("customer", "/account");
  const [bookings, orders, garage, loyalty, plans] = await Promise.all([
    getBookings({ customerId: user.id }),
    getOrders({ customerId: user.id }),
    getGarage({ customerId: user.id }),
    getLoyaltyEntries(user.id),
    getPlans("customer"),
  ]);

  const next = bookings
    .filter((b) => (b.status === "confirmed" || b.status === "pending_payment") && b.end >= MOCK_TODAY)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const nextModel = next ? lookups.model(next.modelId) : undefined;
  const nextBranch = next ? lookups.branch(next.branchId) : undefined;
  const recent = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const points = loyalty.reduce((s, l) => s + l.points, 0);
  const plan = plans.find((p) => p.id === "pl_rider_plus");
  const avgHealth = garage.length ? Math.round(garage.reduce((s, g) => s + g.healthScore, 0) / garage.length) : 0;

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
                  {nextModel ? `${nextModel.make} ${nextModel.model}` : next.modelId} <StatusTag status={next.status} />
                </p>
                <p className="text-sm text-muted">{formatDate(next.start)} to {formatDate(next.end)} · {nextBranch?.name}</p>
                <p className="mt-1 text-xs text-muted">{next.reference} · {formatPrice(next.total)}</p>
              </div>
              <Link href={`/account/rentals/${next.reference}`} className={buttonClass({ variant: "brass" })}>
                <KeyRound className="h-4 w-4" aria-hidden="true" /> Pickup pass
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
          <p className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5 text-brass-strong" aria-hidden="true" /> {plan?.name ?? "Rider"}</p>
          <p className="mt-1 text-sm text-muted">{plan ? `${formatPrice(plan.priceMonthly, { cents: true })}/month · renews Dec 12` : ""}</p>
          <p className="mt-4 flex items-center gap-2 text-sm"><Award className="h-4 w-4 text-brass-strong" aria-hidden="true" /> <strong className="tabular">{points.toLocaleString()}</strong> loyalty points</p>
          <Link href="/account/membership" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold hover:text-brass-strong">Manage <ArrowRight className="h-3 w-3" /></Link>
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
                      <span className="block text-xs text-muted">{formatDate(o.createdAt)} · {o.items.length} item{o.items.length === 1 ? "" : "s"} · {formatPrice(o.total, { cents: true })}</span>
                    </span>
                    <StatusTag status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Garage" action={<Link href="/account/garage" className="text-xs font-semibold hover:text-brass-strong">Open</Link>}>
          <p className="flex items-center gap-2 text-sm"><CarFront className="h-4 w-4 text-brass-strong" aria-hidden="true" /> {garage.length} saved bike{garage.length === 1 ? "" : "s"}</p>
          <p className="tabular mt-3 text-3xl font-bold">{avgHealth}<span className="text-base font-normal text-muted"> / 100</span></p>
          <p className="text-xs text-muted">Average health score</p>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-md border border-line bg-white px-4 py-3 text-center text-sm font-semibold hover:border-brass">{l.label}</Link>
        ))}
      </div>
    </>
  );
}
