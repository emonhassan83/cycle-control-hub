import { BusinessesTable } from "@/components/admin/BusinessesTable";
import { PageHeader } from "@/components/portal/ui";
import { getOrganizations } from "@/lib/data/catalog";

export const metadata = { title: "Businesses" };

export default async function BusinessesPage() {
  const orgs = await getOrganizations();
  return (
    <>
      <PageHeader title="Businesses" description="Onboarding, approval and status of every organization on the platform." />
      <BusinessesTable initial={orgs} />
    </>
  );
}
