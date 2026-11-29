import { UsersTable } from "@/components/admin/UsersTable";
import { PageHeader } from "@/components/portal/ui";
import { getAdminUsers } from "@/lib/data/admin";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const users = await getAdminUsers();
  return (
    <>
      <PageHeader title="Users" description="Every account on the platform: business teams and customers." />
      <UsersTable rows={users} />
    </>
  );
}
