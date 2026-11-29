import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { BookingActions } from "@/components/staff/BookingActions";
import { buttonClass } from "@/components/ui/Button";
import { getBookingDetail } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";
import { cn, formatDate, formatPrice, titleCase } from "@/lib/utils";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Booking ${ref}` };
}

export default async function StaffBookingDetailPage({ params }: Props) {
  const { ref } = await params;
  await requireRole("staff", "/staff");
  // The API scopes bookings to the staff member's branches; anything else is simply not found.
  const detail = await getBookingDetail(ref);
  if (!detail) notFound();
  const { booking, unit, customer, pricing } = detail;

  const picked = ["checked_out", "returned", "completed"].includes(booking.status);
  const returned = ["returned", "completed"].includes(booking.status);
  const timeline = [
    { label: "Booking created", done: true },
    { label: "Payment received", done: booking.status !== "pending_payment" && booking.status !== "cancelled" },
    { label: `Deposit ${booking.depositStatus === "none" ? "not held" : booking.depositStatus}`, done: booking.depositStatus !== "none" },
    { label: "Licence verified", done: booking.licenseVerified },
    { label: "Picked up", done: picked },
    { label: "Returned", done: returned },
  ];

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );

  return (
    <>
      <PageHeader
        title={booking.reference}
        crumbs={[{ label: "Bookings", href: "/staff/bookings" }, { label: booking.reference }]}
        description={<StatusTag status={booking.status} />}
        actions={
          booking.status === "confirmed" || booking.status === "checked_out" ? (
            <Link href={`/staff/handover/${booking.reference}`} className={buttonClass({ variant: "brass", className: "h-12" })}>
              {booking.status === "confirmed" ? "Start handover" : "Start return"}
            </Link>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Rental">
            <dl className="divide-y divide-line">
              {row("Customer", `${customer.name}${customer.phone ? ` · ${customer.phone}` : ""}`)}
              {row("Branch", detail.branchName || "—")}
              {row("Motorcycle", booking.bike)}
              {row("Unit", unit ? `${unit.plate} · VIN …${unit.vinLast6} · ${unit.mileage.toLocaleString()} mi` : "Not assigned")}
              {row("Dates", `${formatDate(booking.start)} to ${formatDate(booking.end)} (${pricing.days} days)`)}
              {row("Pickup / return", `${booking.pickupTime || "—"} / ${booking.returnTime || "—"}`)}
              {row("Protection", titleCase(booking.insurance))}
              {row("Add-ons", detail.addOns.length ? detail.addOns.map((a) => a.name).join(", ") : "None")}
              {row("Mileage", `${pricing.mileageLimit.toLocaleString()} mi included · ${formatPrice(pricing.overagePerMile, { cents: true })}/mi after`)}
              {row("Total", formatPrice(booking.total))}
              {detail.cancelReason && row("Cancelled", detail.cancelReason)}
            </dl>
          </Panel>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Panel title="Deposit">
              <p className="tabular text-2xl font-bold">{formatPrice(booking.deposit)}</p>
              <div className="mt-2"><StatusTag status={booking.depositStatus} /></div>
            </Panel>
            <Panel title="Licence">
              <p className="text-sm">{customer.licence ? `${customer.licence.number}${customer.licence.state ? ` (${customer.licence.state})` : ""}${customer.licence.expiresAt ? `, exp. ${formatDate(customer.licence.expiresAt)}` : ""}` : "No licence on file"}</p>
              <div className="mt-2"><StatusTag status={booking.licenseVerified ? "approved" : "pending"} label={booking.licenseVerified ? "Verified" : "Verify at handover"} /></div>
            </Panel>
          </div>
          {detail.checkout && (
            <Panel title="Handover & return">
              <dl className="divide-y divide-line">
                {row("Handed over", `${formatDate(detail.checkout.at)} · ${detail.checkout.odometer.toLocaleString()} mi · fuel ${detail.checkout.fuelPercent}%`)}
                {detail.returned && row("Miles driven", `${detail.returned.milesDriven.toLocaleString()} mi (${detail.returned.extraMiles} extra)`)}
                {detail.returned && row("Overage charge", formatPrice(detail.returned.overageCharge, { cents: true }))}
                {detail.returned && row("Damage charge", `${formatPrice(detail.returned.damageCharge, { cents: true })}${detail.returned.damageNotes ? ` · ${detail.returned.damageNotes}` : ""}`)}
              </dl>
            </Panel>
          )}
          <BookingActions bookingId={booking.id} notes={detail.notes} canCancel={booking.status === "confirmed" || booking.status === "pending_payment"} />
        </div>
        <Panel title="Timeline">
          <ol className="space-y-4">
            {timeline.map((t) => (
              <li key={t.label} className="flex items-center gap-3 text-sm">
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-full", t.done ? "bg-trail text-white" : "border border-line text-muted")}>
                  {t.done ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-2.5 w-2.5" />}
                </span>
                <span className={t.done ? "font-medium" : "text-muted"}>{t.label}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  );
}
