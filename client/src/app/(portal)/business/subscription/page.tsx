import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { SubscriptionClient } from "@/components/business/SubscriptionClient";
import { PageHeader } from "@/components/portal/ui";
import { getInvoices, getOrgSubscription } from "@/lib/data/business";
import { getPlans } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const { scope } = await getBizScope();
  const [sub, plans, invoices] = await Promise.all([getOrgSubscription(scope), getPlans("business"), getInvoices(scope)]);
  if (!sub) {
    return <PageHeader title="Subscription" description="No active subscription found for your organisation." />;
  }
  const billing = invoices
    .filter((i) => i.description.includes("plan"))
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

  return (
    <>
      <PageHeader title="Subscription" description="Your CycleHub plan, usage and billing." />
      <SubscriptionClient
        plans={plans.map(({ id, name, priceMonthly, tagline, features }) => ({ id, name, priceMonthly, tagline, features }))}
        currentPlanId={sub.planId}
        renewsOn={sub.renewsOn}
        usage={[
          { label: "Branches", used: sub.branchesUsed, limit: sub.branchesLimit },
          { label: "Staff seats", used: sub.seatsUsed, limit: sub.seatsLimit },
          { label: "Motorcycles", used: sub.bikesUsed, limit: sub.planId === "pl_biz_starter" ? 15 : null },
        ]}
        billing={billing}
      />
    </>
  );
}
