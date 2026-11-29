import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, Gauge, KeyRound, ShoppingBag, Wallet, Wrench } from "lucide-react";
import { MoneyTrend, PercentBars } from "@/components/business/charts";
import { getBizScope } from "@/components/business/scope";
import { Panel, PageHeader, StatCard, StatusTag } from "@/components/portal/ui";
import { getMonthlySeries, getPayouts, getOrgFinance } from "@/lib/data/business";
import { getBookings, getInventoryUnits, getOrders, getStockLevels, getWorkOrders, lookups } from "@/lib/data/ops";
import { getBranches } from "@/lib/data/catalog";
import { MOCK_TODAY } from "@/lib/mock/ops";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function BusinessDashboardPage() {
  const { user, scope, branchScope } = await getBizScope();
  const [series, bookings, units, workOrders, orders, stock, branchList, finance, payouts] = await Promise.all([
    getMonthlySeries(scope),
    getBookings(scope),
    getInventoryUnits(scope),
    getWorkOrders(scope),
    getOrders(scope),
    getStockLevels(branchScope),
    getBranches(),
    getOrgFinance(scope),
    getPayouts(scope),
  ]);
  const branches = branchList.filter((b) => b.organizationId === user.organizationId);

  const mtd = series.at(-1);
  const revenueMtd = mtd ? mtd.rentals + mtd.parts + mtd.service + mtd.sales : 0;
  const activeRentals = bookings.filter((b) => b.status === "checked_out").length;
  const rentable = units.filter((u) => u.purpose !== "sale");
  const inUse = rentable.filter((u) => u.status === "rented" || u.status === "reserved").length;
  const utilisation = rentable.length ? Math.round((inUse / rentable.length) * 100) : 0;
  const openWos = workOrders.filter((w) => w.status !== "completed" && w.status !== "cancelled").length;
  const toFulfil = orders.filter((o) => ["paid", "processing", "ready_for_pickup"].includes(o.status)).length;
  const lowStock = stock
    .map((l) => ({ ...l, available: l.onHand - l.reserved, product: lookups.product(l.productId), branch: lookups.branch(l.branchId) }))
    .filter((l) => l.available <= l.reorderPoint)
    .sort((a, b) => a.available - b.available);

  const pickups = bookings.filter((b) => b.start === MOCK_TODAY && b.status === "confirmed");
  const returns = bookings.filter((b) => b.end === MOCK_TODAY && b.status === "checked_out");
  const byBranch = branches.map((b) => {
    const r = rentable.filter((u) => u.branchId === b.id);
    const used = r.filter((u) => u.status === "rented" || u.status === "reserved").length;
    return { label: b.city, utilisation: r.length ? Math.round((used / r.length) * 100) : 0 };
  });
  const recentOrders = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const trend = series.map((s) => ({ label: s.month, Rentals: s.rentals, Parts: s.parts, Service: s.service, Sales: s.sales }));

  return (
    <>
      <PageHeader title="Dashboard" description={`Welcome back, ${user.name.split(" ")[0]}. Here is how Iron Horizon is running today.`} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Revenue (Nov MTD)" value={formatPrice(revenueMtd)} delta={6.4} hint="vs Oct" icon={<Wallet className="h-4 w-4" />} tone="dark" />
        <StatCard label="Active rentals" value={activeRentals} hint={`${pickups.length} pickups today`} icon={<KeyRound className="h-4 w-4" />} />
        <StatCard label="Fleet utilisation" value={`${utilisation}%`} hint={`${inUse} of ${rentable.length} rentable units`} icon={<Gauge className="h-4 w-4" />} />
        <StatCard label="Open work orders" value={openWos} hint="across all branches" icon={<Wrench className="h-4 w-4" />} />
        <StatCard label="Orders to fulfil" value={toFulfil} hint="paid, processing or ready" icon={<ShoppingBag className="h-4 w-4" />} />
        <StatCard label="Low-stock items" value={lowStock.length} hint="at or below reorder point" icon={<Boxes className="h-4 w-4" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title="Revenue by stream" description="Last 12 months" className="xl:col-span-2">
          <MoneyTrend
            data={trend}
            series={[
              { key: "Rentals", name: "Rentals" },
              { key: "Parts", name: "Parts" },
              { key: "Service", name: "Service" },
              { key: "Sales", name: "Bike sales" },
            ]}
          />
        </Panel>
        <Panel title="Payout summary" action={<Link href="/business/finance" className="text-xs font-semibold text-brass-strong">Finance</Link>}>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Available balance</dt><dd className="tabular font-semibold">{formatPrice(finance?.available ?? 0, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Pending</dt><dd className="tabular font-semibold">{formatPrice(finance?.pending ?? 0)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Next payout</dt><dd className="font-semibold">{finance ? formatDate(finance.nextPayoutOn) : "n/a"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Stripe Connect</dt><dd><StatusTag status="active" /></dd></div>
          </dl>
          <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
            {payouts.slice(0, 3).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span>{p.reference}</span>
                <span className="tabular font-semibold">{formatPrice(p.amount, { cents: true })}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Today: pickups & returns" description={formatDate(MOCK_TODAY)} action={<Link href="/business/rentals" className="text-xs font-semibold text-brass-strong">All bookings</Link>}>
          <h3 className="eyebrow mb-2">Pickups ({pickups.length})</h3>
          <ul className="divide-y divide-line text-sm">
            {pickups.length === 0 && <li className="py-2 text-muted">No pickups today.</li>}
            {pickups.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{b.customerName}</b> · {lookups.model(b.modelId)?.model} · {lookups.branch(b.branchId)?.city}</span>
                {b.licenseVerified ? <StatusTag status="approved" label="Licence verified" /> : <StatusTag status="attention" label="Verify licence" />}
              </li>
            ))}
          </ul>
          <h3 className="eyebrow mb-2 mt-5">Returns ({returns.length})</h3>
          <ul className="divide-y divide-line text-sm">
            {returns.length === 0 && <li className="py-2 text-muted">No returns due today.</li>}
            {returns.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{b.customerName}</b> · {lookups.model(b.modelId)?.model} · {lookups.branch(b.branchId)?.city}</span>
                <StatusTag status={b.status} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Utilisation by branch" description="Rentable units on the road or reserved">
          <PercentBars data={byBranch} series={[{ key: "utilisation", name: "Utilisation" }]} height={240} />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Low stock" action={<Link href="/business/stock" className="text-xs font-semibold text-brass-strong">Parts & stock</Link>}>
          <ul className="divide-y divide-line text-sm">
            {lowStock.length === 0 && <li className="py-2 text-muted">All stock levels are healthy.</li>}
            {lowStock.slice(0, 6).map((l) => (
              <li key={`${l.productId}${l.branchId}`} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">{l.product?.name} <span className="text-muted">· {l.branch?.city}</span></span>
                <span className="tabular shrink-0 font-semibold text-signal">{l.available} left</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent orders" action={<Link href="/business/orders" className="text-xs font-semibold text-brass-strong">All orders</Link>}>
          <ul className="divide-y divide-line text-sm">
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
