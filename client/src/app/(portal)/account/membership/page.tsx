import type { Metadata } from "next";
import { MembershipView } from "@/components/account/MembershipView";
import { PageHeader } from "@/components/portal/ui";
import { toPlan } from "@/lib/api/mappers";
import { getCustomerPlans, getSubscription } from "@/lib/data/account";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Membership" };

export default async function AccountMembershipPage() {
  await requireRole("customer", "/account");
  const [plans, sub] = await Promise.all([getCustomerPlans(), getSubscription()]);
  const live = sub.subscription && ["active", "trialing", "past_due"].includes(sub.subscription.status);

  return (
    <>
      <PageHeader title="Membership" description="Your plan and benefits." />
      <MembershipView
        plans={plans}
        current={live && sub.plan ? toPlan(sub.plan) : null}
        renewsAt={live ? sub.subscription!.currentPeriodEnd : null}
        status={live ? sub.subscription!.status : null}
      />
    </>
  );
}
