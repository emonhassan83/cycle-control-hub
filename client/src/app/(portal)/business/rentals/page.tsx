import type { Metadata } from "next";
import Link from "next/link";
import { BookingsClient, type BookingRow } from "@/components/business/BookingsClient";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBranches } from "@/lib/data/catalog";
import { getBookings, lookups } from "@/lib/data/ops";
import { titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "Bookings" };

export default async function RentalsPage() {
  const { user, scope } = await getBizScope();
  const [bookings, allBranches] = await Promise.all([getBookings(scope), getBranches()]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const rows: BookingRow[] = bookings
    .map((b) => ({
      id: b.id,
      reference: b.reference,
      customerName: b.customerName,
      bike: lookups.model(b.modelId) ? `${lookups.model(b.modelId)!.make} ${lookups.model(b.modelId)!.model}` : b.modelId,
      branchId: b.branchId,
      branchName: lookups.branch(b.branchId)?.name ?? b.branchId,
      start: b.start,
      end: b.end,
      status: b.status,
      depositStatus: b.depositStatus,
      deposit: b.deposit,
      licenseVerified: b.licenseVerified,
      total: b.total,
      insurance: titleCase(b.insurance),
    }))
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Every rental across your branches. Select a row for the timeline and actions."
        actions={<Link href="/business/rentals/calendar" className="rounded-sm border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-bone">Availability calendar</Link>}
      />
      <Panel bodyClassName="p-4">
        <BookingsClient rows={rows} branches={branches.map((b) => ({ value: b.id, label: b.name }))} />
      </Panel>
    </>
  );
}
