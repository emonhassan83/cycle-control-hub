import Link from "next/link";
import { Bike, Building2, ClipboardCheck, DollarSign, ShoppingBag, Users, Wallet } from "lucide-react";
import { PendingApprovals } from "@/components/admin/PendingApprovals";
import { chartColors } from "@/components/portal/chart-format";
import { DonutChart, TrendChart } from "@/components/portal/charts";
import { PageHeader, Panel, StatCard } from "@/components/portal/ui";
import { getAdminOrganizations, getOverview } from "@/lib/data/admin";
import { formatNumber, formatPrice } from "@/lib/utils";

export const metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const [ov, orgs] = await Promise.all([getOverview(), getAdminOrganizations()]);
  const pending = orgs.filter((o) => o.status === "pending");
  const active = ov.orgsByStatus.approved ?? 0;
  const users = Object.values(ov.usersByRole).reduce((s, n) => s + n, 0);
  const revenue12 = ov.months.reduce((s, m) => s + m.total, 0);
  const mix = [
    { name: "Parts & gear orders", value: ov.months.reduce((s, m) => s + m.order, 0) },
    { name: "Rentals", value: ov.months.reduce((s, m) => s + m.booking, 0) },
    { name: "Service", value: ov.months.reduce((s, m) => s + m.work_order, 0) },
    { name: "Subscriptions", value: ov.months.reduce((s, m) => s + m.subscription, 0) },
  ];
  const mixTotal = mix.reduce((s, m) => s + m.value, 0);

  return (
    <>
      <PageHeader title="Platform overview" description="Marketplace health, revenue and items that need your attention. Last 12 months." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="GMV (all time)" value={formatPrice(ov.gmvTotal)} hint={`${formatPrice(ov.gmv30)} in the last 30 days`} icon={<DollarSign className="h-5 w-5" />} tone="dark" />
        <StatCard label="Platform fees" value={formatPrice(ov.platformFees)} hint="commission earned" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Active businesses" value={active} hint={`${orgs.length} total`} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Pending approvals" value={pending.length} hint="awaiting review" icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label="Active rentals" value={ov.activeBookings} hint="confirmed or on the road" icon={<Bike className="h-5 w-5" />} />
        <StatCard label="Orders (30 days)" value={ov.orders30} hint={`${formatNumber(users)} user accounts`} icon={<ShoppingBag className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Paid volume by month" description="Last 12 months, all payment types" className="lg:col-span-2">
          <TrendChart data={ov.months.map((m) => ({ label: m.label, total: m.total }))} series={[{ key: "total", name: "Paid volume" }]} format="usdCompact" />
        </Panel>
        <Panel title="Volume mix" description="By payment purpose, last 12 months">
          {mixTotal === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No paid transactions yet.</p>
          ) : (
            <>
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
            </>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel
          title="Top businesses"
          description={`By gross volume · ${formatPrice(revenue12)} paid in 12 months`}
          className="lg:col-span-2"
          bodyClassName="p-0"
          action={<Link href="/admin/businesses" className="text-xs font-semibold text-brass-strong hover:underline">View all</Link>}
        >
          {ov.topOrgs.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">No paid transactions yet, so there is no ranking.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-5 py-2.5 font-semibold">Business</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Payments</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Gross</th>
                  </tr>
                </thead>
                <tbody>
                  {ov.topOrgs.map((o) => (
                    <tr key={o.organizationId} className="border-b border-line last:border-0">
                      <td className="px-5 py-3 font-semibold">
                        <Link href={`/admin/businesses/${o.organizationId}`} className="hover:text-brass-strong">{o.name}</Link>
                      </td>
                      <td className="tabular px-3 py-3 text-right">{formatNumber(o.payments)}</td>
                      <td className="tabular px-5 py-3 text-right">{formatPrice(o.gross, { cents: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Pending approvals" description="Quick review">
          <PendingApprovals orgs={pending} />
        </Panel>
      </div>

      <Panel title="People" className="mt-6">
        <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          {Object.entries(ov.usersByRole).map(([role, n]) => (
            <li key={role} className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brass-strong" aria-hidden="true" />
              <span className="text-muted">{role.replace(/_/g, " ")}</span>
              <span className="tabular ml-auto font-semibold">{n}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
