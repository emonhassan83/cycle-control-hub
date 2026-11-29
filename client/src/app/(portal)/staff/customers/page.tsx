import type { Metadata } from "next";
import { CustomersTable } from "@/components/staff/CustomersTable";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getStaffCustomers } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Customers" };

export default async function StaffCustomersPage() {
  await requireRole("staff", "/staff");
  const rows = await getStaffCustomers();
  return (
    <>
      <PageHeader title="Customers" description="Customers with bookings or orders at your branch." />
      <Panel bodyClassName="p-4 sm:p-5">
        <CustomersTable rows={rows} />
      </Panel>
    </>
  );
}
