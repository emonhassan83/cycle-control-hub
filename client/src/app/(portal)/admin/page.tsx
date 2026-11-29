import Link from "next/link";
import { Activity, Bike, Building2, ClipboardCheck, DollarSign, ShoppingBag, Wallet } from "lucide-react";
import { PendingApprovals } from "@/components/admin/PendingApprovals";
import { chartColors } from "@/components/portal/chart-format";
import { DonutChart, TrendChart } from "@/components/portal/charts";
import { PageHeader, Panel, StatCard, StatusTag } from "@/components/portal/ui";
import { getMonthlySeries, getPlatformActivity, getRevenueMix, getTodayStats } from "@/lib/data/admin";
import { getOrganizations } from "@/lib/data/catalog";
import { formatDate, formatNumber, formatPrice } from "@/lib/utils";

export const metadata = { title: "Overview" };


export default async function AdminOverviewPage() {
  const [series, mix, orgs, activity, today] = await Promise.all([
    getMonthlySeries(),
    getRevenueMix(),
    getOrganizations(),
    getPlatformActivity(),
    getTodayStats(),
  ]);
  const gmv = series.reduce((s, p) => s + p.gmv, 0);
  const revenue = series.reduce((s, p) => s + p.revenue, 0);
  const pending = orgs.filter((o) => o.status === "pending");
  const active = orgs.filter((o) => o.status === "approved").length;
  const top = [...orgs].sort((a, b) => b.monthlyGmv - a.monthlyGmv).slice(0, 5);
  const mixTotal = mix.reduce((s, m) => s + m.value, 0);

  return (
    <>
      <PageHeader title="Platform overview" description="Marketplace health, revenue and items that need your attention. Last 12 months, mock data." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="GMV (12 mo)" value={formatPrice(gmv)} delta={14.2} hint="vs prior period" icon={<DollarSign className="h-5 w-5" />} tone="dark" />
        <StatCard label="Platform revenue" value={formatPrice(revenue)} delta={11.6} hint="commissions + subscriptions" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Active businesses" value={active} hint={`${orgs.length} total`} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Pending approvals" value={pending.length} hint="awaiting review" icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label="Active rentals" value={today.activeRentals} hint="on the road now" icon={<Bike className="h-5 w-5" />} />
        <StatCard label="Orders today" value={today.ordersToday} delta={4.3} hint="vs yesterday" icon={<ShoppingBag className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="GMV and platform revenue" description="Monthly, last 12 months" className="lg:col-span-2">
          <TrendChart
            data={series.map((p) => ({ label: p.label, gmv: p.gmv, revenue: p.revenue }))}
            series={[
              { key: "gmv", name: "GMV" },
              { key: "revenue", name: "Platform revenue" },
            ]}
            format="usdCompact"
          />
        </Panel>
        <Panel title="Revenue mix" description="Platform revenue by stream, November">
          <DonutChart data={mix} />
          <ul className="mt-3 space-y-1.5 text-xs">
            {mix.map((m, i) => (
              <li key={m.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: chartColors[i % chartColors.length] }} />
                  {m.name}
                </span>
                <span className="tabular text-muted">{((m.value / mixTotal) * 100).toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel
          title="Top businesses"
          description="By monthly GMV"
          className="lg:col-span-2"
          bodyClassName="p-0"
          action={<Link href="/admin/businesses" className="text-xs font-semibold text-brass-strong hover:underline">View all</Link>}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-2.5 font-semibold">Business</th>
                  <th className="px-3 py-2.5 font-semibold">Plan</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Fleet</th>
                  <th className="px-3 py-2.5 text-right font-semibold">GMV</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Commission</th>
                </tr>
              </thead>
              <tbody>
                {top.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-semibold">
                      <Link href={`/admin/businesses/${o.id}`} className="hover:text-brass-strong">{o.name}</Link>
                    </td>
                    <td className="px-3 py-3"><StatusTag status={o.plan} /></td>
                    <td className="tabular px-3 py-3 text-right">{formatNumber(o.fleetSize)}</td>
                    <td className="tabular px-3 py-3 text-right">{formatPrice(o.monthlyGmv)}</td>
                    <td className="tabular px-5 py-3 text-right">{formatPrice(Math.round(o.monthlyGmv * o.commissionRate))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Pending approvals" description="Quick review">
          <PendingApprovals initial={pending} />
        </Panel>
      </div>

      <Panel title="Recent platform activity" className="mt-6">
        <ul className="divide-y divide-line">
          {activity.map((a) => (
            <li key={a.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
              <Activity className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />
              <p className="min-w-0 flex-1 text-sm">{a.text}</p>
              <time className="shrink-0 text-xs text-muted" dateTime={a.at}>{formatDate(a.at, { month: "short", day: "numeric" })}</time>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
