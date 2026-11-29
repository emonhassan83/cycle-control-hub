import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/portal/ui";
import { HandoverFlow } from "@/components/staff/HandoverFlow";
import { getBookingDetail } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Handover ${ref}` };
}

export default async function StaffHandoverRunPage({ params }: Props) {
  const { ref } = await params;
  await requireRole("staff", "/staff");
  const detail = await getBookingDetail(ref);
  if (!detail) notFound();
  const { booking, unit } = detail;
  if (booking.status !== "confirmed" && booking.status !== "checked_out") redirect(`/staff/bookings/${booking.reference}`);
  const mode = booking.status === "confirmed" ? "pickup" : "return";

  return (
    <>
      <PageHeader
        title={mode === "pickup" ? "Pickup handover" : "Return check-in"}
        crumbs={[{ label: "Handover & returns", href: "/staff/handover" }, { label: booking.reference }]}
        description={`${booking.customerName} · ${booking.bike}${unit ? ` · ${unit.plate}` : ""}`}
      />
      <HandoverFlow
        key={`${booking.reference}-${mode}`}
        mode={mode}
        booking={{
          id: booking.id,
          reference: booking.reference,
          customerName: booking.customerName,
          bike: booking.bike,
          deposit: booking.deposit,
          depositStatus: booking.depositStatus,
          licenseVerified: booking.licenseVerified,
          days: detail.pricing.days,
          mileageLimit: detail.pricing.mileageLimit,
          overagePerMile: detail.pricing.overagePerMile,
          agreementAcceptedAt: detail.agreementAcceptedAt,
        }}
        licenceOnFile={detail.customer.licence?.number ?? ""}
        startOdometer={mode === "return" ? (detail.checkout?.odometer ?? unit?.mileage ?? 0) : (unit?.mileage ?? 0)}
      />
    </>
  );
}
