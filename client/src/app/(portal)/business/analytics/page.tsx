import type { Metadata } from "next";
import { CountBars, MoneyTrend, PercentBars } from "@/components/business/charts";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel, StatCard } from "@/components/portal/ui";
import { getMonthlySeries, getServiceThroughput, getTopSellers } from "@/lib/data/business";
import { getBookings, getInventoryUnits, lookups } from "@/lib/data/ops";
import { getBranches } from "@/lib/data/catalog";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

const PERIOD_START = "2026-11-01";
const PERIOD_END = "2026-11-28";
const PERIOD_DAYS = 28;
const dayNum = (iso: string) => Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / 86_400_000);
const overlapDays = (start: string, end: string) =>
  Math.max(0, Math.min(dayNum(end), dayNum(PERIOD_END)) - Math.max(dayNum(start), dayNum(PERIOD_START)) + 1);

export default async function AnalyticsPage() {
  const { user, scope } = await getBizScope();
  const [series, throughput, sellers, bookings, units, allBranches] = await Promise.all([
    getMonthlySeries(scope),
    getServiceThroughput(scope),
    getTopSellers(scope),
    getBookings(scope),
    getInventoryUnits(scope),
    getBranches(),
  ]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const rentable = units.filter((u) => u.purpose !== "sale");
  const live = bookings.filter((b) => b.status !== "cancelled" && b.status !== "pending_payment");

  const util = (unitIds: Set<string>) => {
    if (unitIds.size === 0) return 0;
    const days = live.filter((b) => unitIds.has(b.unitId)).reduce((s, b) => s + overlapDays(b.start, b.end), 0);
    return Math.min(100, Math.round((days / (unitIds.size * PERIOD_DAYS)) * 100));
  };
  const byModel = [...new Set(rentable.map((u) => u.modelId))].map((id) => ({
    label: lookups.model(id)?.model ?? id,
    utilisation: util(new Set(rentable.filter((u) => u.modelId === id).map((u) => u.id))),
  }));
  const byBranch = branches.map((b) => ({ label: b.city, utilisation: util(new Set(rentable.filter((u) => u.branchId === b.id).map((u) => u.id))) }));

  const fleet = units.length || 1;
  const revPerBike = series.map((s) => ({ label: s.month, revenue: Math.round(s.rentals / fleet) }));
  const avgLen = series.map((s) => ({ label: s.month, days: Number((s.rentalDays / Math.max(s.rentalCount, 1)).toFixed(1)) }));
  const latestLen = avgLen.at(-1)?.days ?? 0;
  const totalRevenue = series.reduce((s, m) => s + m.rentals + m.parts + m.service + m.sales, 0);

  return (
    <>
      <PageHeader title="Analytics" description={`Utilisation measured over ${PERIOD_START} to ${PERIOD_END}. Trends cover the last 12 months.`} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="12-month revenue" value={formatPrice(totalRevenue)} delta={9.2} hint="vs prior 12 months" tone="dark" />
        <StatCard label="Avg rental length" value={`${latestLen} days`} hint="latest month" />
        <StatCard label="Rentable units" value={rentable.length} hint={`of ${units.length} in fleet`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Utilisation by model" description="Booked days as a share of available days">
          <PercentBars data={byModel} series={[{ key: "utilisation", name: "Utilisation" }]} layout="vertical" height={Math.max(240, byModel.length * 34)} />
        </Panel>
        <Panel title="Utilisation by branch">
          <PercentBars data={byBranch} series={[{ key: "utilisation", name: "Utilisation" }]} height={Math.max(240, 240)} />
        </Panel>
        <Panel title="Rental revenue per bike" description="Monthly rentals revenue divided by fleet size">
          <MoneyTrend data={revPerBike} series={[{ key: "revenue", name: "Revenue per bike" }]} />
        </Panel>
        <Panel title="Average rental length (days)">
          <CountBars data={avgLen} series={[{ key: "days", name: "Days" }]} />
        </Panel>
        <Panel title="Parts top sellers" description="Units sold, last 90 days">
          <CountBars data={sellers.map((s) => ({ label: s.name, units: s.units }))} series={[{ key: "units", name: "Units sold" }]} layout="vertical" height={260} />
        </Panel>
        <Panel title="Service throughput" description="Completed work orders per month">
          <CountBars data={throughput.map((t) => ({ label: t.month, completed: t.completed }))} series={[{ key: "completed", name: "Completed" }]} />
          <p className="mt-2 text-xs text-muted">Average turnaround {(throughput.reduce((s, t) => s + t.avgTurnaroundDays, 0) / Math.max(throughput.length, 1)).toFixed(1)} days.</p>
        </Panel>
      </div>
    </>
  );
}
