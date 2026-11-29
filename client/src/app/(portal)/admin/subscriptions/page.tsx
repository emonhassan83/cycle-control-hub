import { Repeat, TrendingDown, Users } from "lucide-react";
import { SubscriptionsView } from "@/components/admin/SubscriptionsView";
import { PageHeader, StatCard } from "@/components/portal/ui";
import { getActiveSubscriptions, getSubscriptionStats } from "@/lib/data/admin";
import { getPlans } from "@/lib/data/catalog";
import { formatNumber, formatPrice } from "@/lib/utils";

export const metadata = { title: "Subscriptions" };

export default async function SubscriptionsPage() {
  const [business, customer, subs, stats] = await Promise.all([
    getPlans("business"),
    getPlans("customer"),
    getActiveSubscriptions(),
    getSubscriptionStats(),
  ]);
  return (
    <>
      <PageHeader title="Subscriptions" description="SaaS plans for businesses and membership plans for customers." />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="MRR" value={formatPrice(stats.mrr)} delta={stats.mrrDelta} hint="vs last month" icon={<Repeat className="h-5 w-5" />} tone="dark" />
        <StatCard label="Active subscribers" value={formatNumber(stats.activeBusinessSubs + stats.activeCustomerSubs)} hint={`${stats.activeBusinessSubs} businesses · ${formatNumber(stats.activeCustomerSubs)} customers`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Monthly churn" value={`${stats.churnRate}%`} hint={`${Math.abs(stats.churnDelta)} pts lower than last month`} icon={<TrendingDown className="h-5 w-5" />} />
      </div>
      <SubscriptionsView plans={[...business, ...customer]} subscriptions={subs} />
    </>
  );
}
