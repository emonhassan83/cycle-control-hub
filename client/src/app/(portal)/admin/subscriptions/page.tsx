import { Repeat, TrendingDown, Users } from "lucide-react";
import { SubscriptionsView } from "@/components/admin/SubscriptionsView";
import { PageHeader, StatCard } from "@/components/portal/ui";
import { getAdminPlans, getAdminSubscriptions } from "@/lib/data/admin";
import { formatNumber, formatPrice } from "@/lib/utils";

export const metadata = { title: "Subscriptions" };

export default async function SubscriptionsPage() {
  const [plans, subs] = await Promise.all([getAdminPlans(), getAdminSubscriptions()]);
  const byCode = new Map(plans.map((p) => [p.code, p]));
  const live = subs.filter((s) => s.status === "active" || s.status === "trialing" || s.status === "past_due");
  const mrr = live.reduce((sum, s) => {
    const p = byCode.get(s.planCode);
    if (!p) return sum;
    return sum + (s.interval === "year" ? p.priceYearly / 12 : p.priceMonthly);
  }, 0);
  const canceled = subs.filter((s) => s.status === "canceled").length;
  const churn = subs.length ? (canceled / subs.length) * 100 : 0;

  return (
    <>
      <PageHeader title="Subscriptions" description="SaaS plans for businesses and membership plans for customers." />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="MRR" value={formatPrice(mrr, { cents: true })} hint="active subscriptions, normalised monthly" icon={<Repeat className="h-5 w-5" />} tone="dark" />
        <StatCard label="Active subscribers" value={formatNumber(live.length)} hint={`${live.filter((s) => s.audience === "business").length} businesses · ${live.filter((s) => s.audience === "customer").length} customers`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Canceled share" value={`${churn.toFixed(1)}%`} hint={`${canceled} of ${subs.length} subscriptions`} icon={<TrendingDown className="h-5 w-5" />} />
      </div>
      <SubscriptionsView plans={plans} subscriptions={subs} />
    </>
  );
}
