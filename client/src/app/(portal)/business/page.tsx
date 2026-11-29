import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, Gauge, KeyRound, ShoppingBag, Wallet, Wrench } from "lucide-react";
import { MoneyTrend, PercentBars } from "@/components/business/charts";
import { Panel, PageHeader, StatCard, StatusTag } from "@/components/portal/ui";
import {
  getBranchStats,
  getFinance,
  getLowStock,
  getOrdersToFulfil,
  getOrg,
  getOverview,
  getRecentOrders,
  getTodayActivity,
} from "@/lib/data/business";
import { requireRole } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const monthLabel = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-US", { month: "short" });

export default async function BusinessDashboardPage() {
  const user = await requireRole("business_owner", "/business");
  const [org, overview, branchStats, today, lowStock, recentOrders, toFulfil, finance] = await Promise.all([
    getOrg(),
    getOverview(),
    getBranchStats(),
    getTodayActivity(),
    getLowStock(),
    getRecentOrders(),
    getOrdersToFulfil(),
    getFinance(),
  ]);

  const months = overview.months;
  const mtd = months.at(-1);
  const prev = months.at(-2);
  const delta = mtd && prev && prev.total > 0 ? ((mtd.total - prev.total) / prev.total) * 100 : undefined;
  const openWos = Object.values(overview.openWorkOrders).reduce((s, n) => s + n, 0);
  const activeRentals = overview.bookingsByStatus.checked_out ?? 0;
  const trend = months.map((m) => ({ label: monthLabel(m.month), Rentals: m.rentals, Parts: m.orders, Service: m.services }));
  const pending = org.status !== "approved";

  return (
    <>
      {pending && (
        <div role="status" className="mb-6 rounded-md border border-caution bg-caution-soft p-4 text-sm text-[#8a520f]">
          <p className="font-bold">{org.status === "suspended" ? "Your business is suspended" : "Your business is pending approval"}</p>
          <p className="mt-1">
            {org.status === "suspended"
              ? "Customers cannot book or buy from you right now. Contact CycleHub support."
              : "A CycleHub administrator is reviewing your application. Until it is approved you can set up branches, fleet, rates and stock, but you cannot publish sale listings and your rentals and products are not visible to customers."}
          </p>
        </div>
      )}
      <PageHeader title="Dashboard" description={`Welcome back, ${user.name.split(" ")[0]}. Here is how ${org.name} is running today.`} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label={`Revenue (${mtd ? monthLabel(mtd.month) : "this month"})`} value={formatPrice(mtd?.total ?? 0)} delta={delta} hint={delta === undefined ? "No prior month to compare" : "vs last month"} icon={<Wallet className="h-4 w-4" />} tone="dark" />
        <StatCard label="Active rentals" value={activeRentals} hint={`${overview.upcomingPickups} upcoming pickups`} icon={<KeyRound className="h-4 w-4" />} />
        <StatCard label="Fleet utilisation" value={`${overview.utilisationPct}%`} hint={`Last ${overview.utilisationWindow} days`} icon={<Gauge className="h-4 w-4" />} />
        <StatCard label="Open work orders" value={openWos} hint="across all branches" icon={<Wrench className="h-4 w-4" />} />
        <StatCard label="Orders to fulfil" value={toFulfil} hint="paid, processing or ready" icon={<ShoppingBag className="h-4 w-4" />} />
        <StatCard label="Low-stock items" value={overview.lowStockCount} hint="at or below reorder point" icon={<Boxes className="h-4 w-4" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title="Revenue by stream" description="Last 12 months" className="xl:col-span-2">
          <MoneyTrend data={trend} series={[{ key: "Rentals", name: "Rentals" }, { key: "Parts", name: "Parts & gear" }, { key: "Service", name: "Service" }]} />
        </Panel>
        <Panel title="Payouts" action={<Link href="/business/finance" className="text-xs font-semibold text-brass-strong">Finance</Link>}>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Paid out</dt><dd className="tabular font-semibold">{formatPrice(finance.account.paid, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Awaiting transfer</dt><dd className="tabular font-semibold">{formatPrice(finance.account.pending, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Commission</dt><dd className="font-semibold">{(finance.account.commissionBps / 100).toFixed(1)}%</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Stripe Connect</dt><dd><StatusTag status={finance.account.status} /></dd></div>
          </dl>
          <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
            {finance.payouts.length === 0 && <li className="py-2 text-muted">No payouts yet.</li>}
            {finance.payouts.slice(0, 3).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span>{p.reference}</span>
                <span className="tabular font-semibold">{formatPrice(p.amount, { cents: true })}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Today: pickups & returns" description={today.date ? formatDate(today.date) : undefined} action={<Link href="/business/rentals" className="text-xs font-semibold text-brass-strong">All bookings</Link>}>
          <h3 className="eyebrow mb-2">Pickups ({today.pickups.length})</h3>
          <ul className="divide-y divide-line text-sm">
            {today.pickups.length === 0 && <li className="py-2 text-muted">No pickups today.</li>}
            {today.pickups.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{b.customerName}</b> · {b.bike}</span>
                {b.licenseVerified ? <StatusTag status="approved" label="Licence verified" /> : <StatusTag status="attention" label="Verify licence" />}
              </li>
            ))}
          </ul>
          <h3 className="eyebrow mb-2 mt-5">Returns ({today.returns.length})</h3>
          <ul className="divide-y divide-line text-sm">
            {today.returns.length === 0 && <li className="py-2 text-muted">No returns due today.</li>}
            {today.returns.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{b.customerName}</b> · {b.bike}</span>
                <StatusTag status={b.status} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Utilisation by branch" description="Share of unit-days booked, last 30 days">
          {branchStats.length === 0 ? (
            <p className="text-sm text-muted">No branches yet.</p>
          ) : (
            <PercentBars data={branchStats.map((b) => ({ label: b.city, utilisation: b.utilisation }))} series={[{ key: "utilisation", name: "Utilisation" }]} height={240} />
          )}
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Low stock" action={<Link href="/business/stock" className="text-xs font-semibold text-brass-strong">Parts & stock</Link>}>
          <ul className="divide-y divide-line text-sm">
            {lowStock.length === 0 && <li className="py-2 text-muted">All stock levels are healthy.</li>}
            {lowStock.slice(0, 6).map((l) => (
              <li key={l.key} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">{l.name} <span className="text-muted">· {l.city}</span></span>
                <span className="tabular shrink-0 font-semibold text-signal">{l.available} left</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent orders" action={<Link href="/business/orders" className="text-xs font-semibold text-brass-strong">All orders</Link>}>
          <ul className="divide-y divide-line text-sm">
            {recentOrders.length === 0 && <li className="py-2 text-muted">No orders yet.</li>}
            {recentOrders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{o.number}</b> · {o.customerName}</span>
                <span className="flex items-center gap-3"><StatusTag status={o.status} /><span className="tabular font-semibold">{formatPrice(o.total, { cents: true })}</span></span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
