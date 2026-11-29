import type { Metadata } from "next";
import { SubscriptionClient } from "@/components/business/SubscriptionClient";
import { PageHeader } from "@/components/portal/ui";
import { getSubscriptionView } from "@/lib/data/business";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const s = await getSubscriptionView();
  return (
    <>
      <PageHeader title="Subscription" description="Your CycleHub plan, usage and billing." />
      <SubscriptionClient
        plans={s.plans}
        currentPlanId={s.currentPlanCode}
        hasSubscription={s.hasSubscription}
        status={s.status}
        renewsOn={s.renewsOn}
        usage={[
          { label: "Branches", used: s.usage.branches, limit: null },
          { label: "Team members", used: s.usage.staff, limit: null },
          { label: "Motorcycles", used: s.usage.units, limit: null },
        ]}
        billing={s.billing}
      />
    </>
  );
}
