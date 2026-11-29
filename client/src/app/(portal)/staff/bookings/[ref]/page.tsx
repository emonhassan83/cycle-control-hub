import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { getInsuranceOptions, getRentalAddOns } from "@/lib/data/catalog";
import { getBookingByRef, getInventoryUnits, lookups } from "@/lib/data/ops";
import { getLicence } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { cn, daysBetween, formatDate, formatPrice, titleCase } from "@/lib/utils";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Booking ${ref}` };
}

export default async function StaffBookingDetailPage({ params }: Props) {
  const { ref } = await params;
  const user = await requireRole("staff", "/staff");
  const booking = await getBookingByRef(ref);
  // Tenant + branch isolation: staff only see bookings of their own branch(es).
  if (!booking || booking.organizationId !== user.organizationId || !user.branchIds?.includes(booking.branchId)) notFound();

  const [units, addOns, insurance, licence] = await Promise.all([
    getInventoryUnits({ organizationId: user.organizationId, branchIds: user.branchIds }),
    getRentalAddOns(),
    getInsuranceOptions(),
    getLicence(booking.customerId),
  ]);
  const model = lookups.model(booking.modelId);
  const unit = units.find((u) => u.id === booking.unitId);
  const ins = insurance.find((i) => i.tier === booking.insurance);
  const days = daysBetween(booking.start, booking.end);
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
              {row("Customer", booking.customerName)}
              {row("Motorcycle", model ? `${model.year} ${model.make} ${model.model}` : booking.modelId)}
              {row("Unit", unit ? `${unit.plate} · VIN …${unit.vinLast6} · ${unit.mileage.toLocaleString()} mi` : "Not assigned")}
              {row("Dates", `${formatDate(booking.start)} to ${formatDate(booking.end)} (${days} days)`)}
              {row("Protection", ins ? `${ins.name} · ${formatPrice(ins.pricePerDay)}/day · ${formatPrice(ins.deductible)} deductible` : titleCase(booking.insurance))}
              {row("Add-ons", booking.addOnIds.length ? booking.addOnIds.map((id) => addOns.find((a) => a.id === id)?.name ?? id).join(", ") : "None")}
              {row("Total", formatPrice(booking.total))}
            </dl>
          </Panel>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Panel title="Deposit">
              <p className="tabular text-2xl font-bold">{formatPrice(booking.deposit)}</p>
              <div className="mt-2"><StatusTag status={booking.depositStatus} /></div>
            </Panel>
            <Panel title="Licence">
              <p className="text-sm">{licence ? `${licence.number} (${licence.state}), exp. ${formatDate(licence.expiry)}` : "No licence on file"}</p>
              <div className="mt-2"><StatusTag status={booking.licenseVerified ? "approved" : "pending"} label={booking.licenseVerified ? "Verified" : "Verify at handover"} /></div>
            </Panel>
          </div>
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
