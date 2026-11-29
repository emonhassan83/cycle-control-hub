import type { Metadata } from "next";
import { BookingsTable, type BookingRow } from "@/components/staff/BookingsTable";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBookings, lookups } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Bookings" };

export default async function StaffBookingsPage() {
  const user = await requireRole("staff", "/staff");
  const bookings = await getBookings({ organizationId: user.organizationId, branchIds: user.branchIds });
  const rows: BookingRow[] = bookings
    .map((b) => {
      const m = lookups.model(b.modelId);
      return {
        reference: b.reference,
        customerName: b.customerName,
        bike: m ? `${m.make} ${m.model}` : b.modelId,
        start: b.start,
        end: b.end,
        status: b.status,
        depositStatus: b.depositStatus,
        licenseVerified: b.licenseVerified,
        total: b.total,
      };
    })
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <>
      <PageHeader title="Bookings" description="Rental bookings for your branch." />
      <Panel bodyClassName="p-4 sm:p-5">
        <BookingsTable rows={rows} />
      </Panel>
    </>
  );
}
