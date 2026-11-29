import type { Metadata } from "next";
import Link from "next/link";
import { BookingsClient } from "@/components/business/BookingsClient";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBookingRows, getBranchOptions } from "@/lib/data/business";

export const metadata: Metadata = { title: "Bookings" };

export default async function RentalsPage() {
  const [rows, branches] = await Promise.all([getBookingRows(), getBranchOptions()]);
  return (
    <>
      <PageHeader
        title="Bookings"
        description="Every rental across your branches. Select a row for the timeline and actions."
        actions={
          <>
            <Link href="/business/rentals/rates" className="rounded-sm border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-bone">Rates & rules</Link>
            <Link href="/business/rentals/calendar" className="rounded-sm border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-bone">Availability calendar</Link>
          </>
        }
      />
      <Panel bodyClassName="p-4">
        <BookingsClient rows={rows} branches={branches.map((b) => ({ value: b.value, label: b.name }))} />
      </Panel>
    </>
  );
}
