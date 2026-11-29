import type { Metadata } from "next";
import { MembershipView } from "@/components/account/MembershipView";
import { PageHeader } from "@/components/portal/ui";
import { getPlans } from "@/lib/data/catalog";
import { getLoyaltyEntries } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Membership" };

export default async function AccountMembershipPage() {
  const user = await requireRole("customer", "/account");
  const [plans, loyalty] = await Promise.all([getPlans("customer"), getLoyaltyEntries(user.id)]);
  const history = [...loyalty].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Membership" description="Your plan, benefits and loyalty points." />
      <MembershipView plans={plans} currentId="pl_rider_plus" points={loyalty.reduce((s, l) => s + l.points, 0)} history={history} />
    </>
  );
}
