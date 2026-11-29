import { UsersTable } from "@/components/admin/UsersTable";
import { PageHeader } from "@/components/portal/ui";
import { getAllUsers } from "@/lib/data/admin";
import { getOrganizations } from "@/lib/data/catalog";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const [users, orgs] = await Promise.all([getAllUsers(), getOrganizations()]);
  const rows = users.map((u) => ({ ...u, orgName: orgs.find((o) => o.id === u.organizationId)?.name }));
  return (
    <>
      <PageHeader title="Users" description="Every account on the platform: business teams and customers." />
      <UsersTable initial={rows} />
    </>
  );
}
