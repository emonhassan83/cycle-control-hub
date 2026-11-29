import type { Metadata } from "next";
import { CountBars, MoneyTrend, PercentBars } from "@/components/business/charts";
import { PageHeader, Panel, StatCard } from "@/components/portal/ui";
import { getBranchStats, getOverview, getRentalLengths, getServiceThroughput } from "@/lib/data/business";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

const monthLabel = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-US", { month: "short" });

export default async function AnalyticsPage() {
  const [overview, branches, lengths, throughput] = await Promise.all([getOverview(), getBranchStats(), getRentalLengths(), getServiceThroughput()]);

  const fleet = branches.reduce((s, b) => s + b.fleetSize, 0) || 1;
  const totalRevenue = overview.months.reduce((s, m) => s + m.total, 0);
  const revPerBike = overview.months.map((m) => ({ label: monthLabel(m.month), revenue: Math.round(m.rentals / fleet) }));
  const avgLen = lengths.map((l) => ({ label: monthLabel(l.month), days: l.days }));
  const latestLen = avgLen.at(-1)?.days ?? 0;
  const avgTurn = throughput.reduce((s, t) => s + t.avgTurnaroundDays, 0) / Math.max(throughput.length, 1);

  return (
    <>
      <PageHeader title="Analytics" description={`Utilisation is measured over the last ${overview.utilisationWindow} days. Revenue trends cover the last 12 months.`} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="12-month revenue" value={formatPrice(totalRevenue)} hint="rentals, parts and service" tone="dark" />
        <StatCard label="Avg rental length" value={`${latestLen} days`} hint="latest month with rentals" />
        <StatCard label="Fleet size" value={fleet} hint={`${overview.utilisationPct}% utilised overall`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Most booked models" description="Bookings per model">
          {overview.topModels.length === 0 ? (
            <p className="text-sm text-muted">No bookings yet.</p>
          ) : (
            <CountBars data={overview.topModels.map((m) => ({ label: m.name, bookings: m.bookings }))} series={[{ key: "bookings", name: "Bookings" }]} layout="vertical" height={Math.max(240, overview.topModels.length * 40)} />
          )}
        </Panel>
        <Panel title="Utilisation by branch" description="Share of unit-days booked">
          {branches.length === 0 ? <p className="text-sm text-muted">No branches yet.</p> : <PercentBars data={branches.map((b) => ({ label: b.city, utilisation: b.utilisation }))} series={[{ key: "utilisation", name: "Utilisation" }]} height={240} />}
        </Panel>
        <Panel title="Rental revenue per bike" description="Monthly rentals revenue divided by fleet size">
          <MoneyTrend data={revPerBike} series={[{ key: "revenue", name: "Revenue per bike" }]} />
        </Panel>
        <Panel title="Average rental length (days)">
          {avgLen.length === 0 ? <p className="text-sm text-muted">No completed bookings yet.</p> : <CountBars data={avgLen} series={[{ key: "days", name: "Days" }]} />}
        </Panel>
        <Panel title="Parts top sellers" description="Not available yet">
          <p className="text-sm text-muted">Product sales rankings are not reported by the API yet. Revenue from parts and gear is included in the totals above.</p>
        </Panel>
        <Panel title="Service throughput" description="Completed work orders per month">
          {throughput.length === 0 ? (
            <p className="text-sm text-muted">No completed work orders yet.</p>
          ) : (
            <>
              <CountBars data={throughput.map((t) => ({ label: monthLabel(t.month), completed: t.completed }))} series={[{ key: "completed", name: "Completed" }]} />
              <p className="mt-2 text-xs text-muted">Average turnaround {avgTurn.toFixed(1)} days.</p>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
