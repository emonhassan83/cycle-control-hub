import type { Metadata } from "next";
import { RentalTabs, type RentalItem } from "@/components/account/RentalTabs";
import { PageHeader } from "@/components/portal/ui";
import { toBooking } from "@/lib/api/mappers";
import { getMyBookings } from "@/lib/data/account";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My rentals" };

export default async function AccountRentalsPage() {
  await requireRole("customer", "/account");
  const raw = await getMyBookings();
  const items = raw.map((r): RentalItem & { start: string } => {
    const b = toBooking(r);
    const m = r.modelId && typeof r.modelId === "object" ? r.modelId : null;
    return {
      reference: b.reference,
      bike: m ? `${m.make} ${m.model}` : "Motorcycle",
      media: m?.media ?? "scene-keys",
      branch: r.branchId?.name ?? "",
      start: b.start,
      end: b.end,
      status: b.status,
      total: b.total,
    };
  });
  const isUpcoming = (s: string) => s === "confirmed" || s === "pending_payment" || s === "checked_out";
  const upcoming = items.filter((b) => isUpcoming(b.status)).sort((a, b) => a.start.localeCompare(b.start));
  const past = items.filter((b) => !isUpcoming(b.status)).sort((a, b) => b.start.localeCompare(a.start));

  return (
    <>
      <PageHeader title="My rentals" description="Upcoming and past motorcycle rentals." />
      <RentalTabs upcoming={upcoming} past={past} />
    </>
  );
}
