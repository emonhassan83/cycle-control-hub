import { CommissionsView } from "@/components/admin/CommissionsView";
import { PageHeader } from "@/components/portal/ui";
import { getCommissionOverrides, getCommissionRules } from "@/lib/data/admin";
import { getOrganizations } from "@/lib/data/catalog";

export const metadata = { title: "Commissions" };

export default async function CommissionsPage() {
  const [orgs, rules, overrides] = await Promise.all([getOrganizations(), getCommissionRules(), getCommissionOverrides()]);
  return (
    <>
      <PageHeader title="Commissions" description="Platform fee per plan, negotiated overrides and what each business has earned CycleHub." />
      <CommissionsView orgs={orgs} rules={rules} overrides={overrides} />
    </>
  );
}
