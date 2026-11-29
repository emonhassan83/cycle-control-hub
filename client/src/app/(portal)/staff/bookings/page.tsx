import type { Metadata } from "next";
import { BookingsTable, type BookingRow } from "@/components/staff/BookingsTable";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getStaffBookings } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Bookings" };

export default async function StaffBookingsPage() {
  await requireRole("staff", "/staff");
  const bookings = await getStaffBookings();
  const rows: BookingRow[] = bookings.map((b) => ({
    reference: b.reference,
    customerName: b.customerName,
    bike: b.bike,
    start: b.start,
    end: b.end,
    status: b.status,
    depositStatus: b.depositStatus,
    licenseVerified: b.licenseVerified,
    total: b.total,
  }));

  return (
    <>
      <PageHeader title="Bookings" description="Rental bookings for your branch." />
      <Panel bodyClassName="p-4 sm:p-5">
        <BookingsTable rows={rows} />
      </Panel>
    </>
  );
}
