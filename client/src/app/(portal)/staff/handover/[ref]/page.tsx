import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/portal/ui";
import { HandoverFlow } from "@/components/staff/HandoverFlow";
import { getBookingByRef, getInventoryUnits, lookups } from "@/lib/data/ops";
import { getLicenceNumber } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { daysBetween } from "@/lib/utils";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Handover ${ref}` };
}

export default async function StaffHandoverRunPage({ params }: Props) {
  const { ref } = await params;
  const user = await requireRole("staff", "/staff");
  const booking = await getBookingByRef(ref);
  if (!booking || booking.organizationId !== user.organizationId || !user.branchIds?.includes(booking.branchId)) notFound();
  if (booking.status !== "confirmed" && booking.status !== "checked_out") redirect(`/staff/bookings/${booking.reference}`);

  const [units, licenceNumber] = await Promise.all([
    getInventoryUnits({ organizationId: user.organizationId, branchIds: user.branchIds }),
    getLicenceNumber(booking.customerId),
  ]);
  const unit = units.find((u) => u.id === booking.unitId);
  const model = lookups.model(booking.modelId);
  const mode = booking.status === "confirmed" ? "pickup" : "return";

  return (
    <>
      <PageHeader
        title={mode === "pickup" ? "Pickup handover" : "Return check-in"}
        crumbs={[{ label: "Handover & returns", href: "/staff/handover" }, { label: booking.reference }]}
        description={`${booking.customerName} · ${model ? `${model.make} ${model.model}` : booking.modelId}${unit ? ` · ${unit.plate}` : ""}`}
      />
      <HandoverFlow
        mode={mode}
        booking={{
          reference: booking.reference,
          customerName: booking.customerName,
          bike: model ? `${model.year} ${model.make} ${model.model}` : booking.modelId,
          deposit: booking.deposit,
          depositStatus: booking.depositStatus,
          licenseVerified: booking.licenseVerified,
          days: daysBetween(booking.start, booking.end),
        }}
        licenceOnFile={licenceNumber}
        pickupOdometer={unit?.mileage ?? 0}
      />
    </>
  );
}
