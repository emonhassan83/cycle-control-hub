import type { Metadata } from "next";
import { RentalTabs, type RentalItem } from "@/components/account/RentalTabs";
import { PageHeader } from "@/components/portal/ui";
import { getBookings, lookups } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My rentals" };

export default async function AccountRentalsPage() {
  const user = await requireRole("customer", "/account");
  const bookings = await getBookings({ customerId: user.id });
  const toItem = (b: (typeof bookings)[number]): RentalItem => {
    const m = lookups.model(b.modelId);
    return {
      reference: b.reference,
      bike: m ? `${m.make} ${m.model}` : b.modelId,
      media: m?.media ?? "scene-keys",
      branch: lookups.branch(b.branchId)?.name ?? "",
      start: b.start,
      end: b.end,
      status: b.status,
      total: b.total,
    };
  };
  const isUpcoming = (s: string) => s === "confirmed" || s === "pending_payment" || s === "checked_out";
  const upcoming = bookings.filter((b) => isUpcoming(b.status)).sort((a, b) => a.start.localeCompare(b.start)).map(toItem);
  const past = bookings.filter((b) => !isUpcoming(b.status)).sort((a, b) => b.start.localeCompare(a.start)).map(toItem);

  return (
    <>
      <PageHeader title="My rentals" description="Upcoming and past motorcycle rentals." />
      <RentalTabs upcoming={upcoming} past={past} />
    </>
  );
}
