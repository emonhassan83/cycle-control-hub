import { BusinessesTable } from "@/components/admin/BusinessesTable";
import { PageHeader } from "@/components/portal/ui";
import { getAdminOrganizations } from "@/lib/data/admin";

export const metadata = { title: "Businesses" };

export default async function BusinessesPage() {
  const orgs = await getAdminOrganizations();
  return (
    <>
      <PageHeader title="Businesses" description="Onboarding, approval and status of every organization on the platform." />
      <BusinessesTable rows={orgs} />
    </>
  );
}
