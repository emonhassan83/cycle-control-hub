import { CommissionsView } from "@/components/admin/CommissionsView";
import { PageHeader } from "@/components/portal/ui";
import { getAdminOrganizations, getAdminPlans, getOverview } from "@/lib/data/admin";

export const metadata = { title: "Commissions" };

export default async function CommissionsPage() {
  const [orgs, plans, ov] = await Promise.all([getAdminOrganizations(), getAdminPlans(), getOverview()]);
  const gross = Object.fromEntries(ov.topOrgs.map((o) => [o.organizationId, o.gross]));
  return (
    <>
      <PageHeader title="Commissions" description="Platform fee per plan, business-specific rates and the effective rate each business pays." />
      <CommissionsView orgs={orgs} plans={plans} gross={gross} />
    </>
  );
}
