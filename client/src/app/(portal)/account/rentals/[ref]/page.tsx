import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelRental } from "@/components/account/CancelRental";
import { QrPass } from "@/components/account/QrPass";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { getInsuranceOptions, getRentalAddOns } from "@/lib/data/catalog";
import { getBookingByRef, lookups } from "@/lib/data/ops";
import { addDays, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { daysBetween, formatDate, formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Rental ${ref}` };
}

export default async function AccountRentalDetailPage({ params }: Props) {
  const { ref } = await params;
  const user = await requireRole("customer", "/account");
  const booking = await getBookingByRef(ref);
  if (!booking || booking.customerId !== user.id) notFound();

  const [insurance, addOns] = await Promise.all([getInsuranceOptions(), getRentalAddOns()]);
  const model = lookups.model(booking.modelId);
  const branch = lookups.branch(booking.branchId);
  const ins = insurance.find((i) => i.tier === booking.insurance);
  const days = daysBetween(booking.start, booking.end);

  const upcoming = booking.status === "confirmed" || booking.status === "pending_payment";
  const freeUntil = addDays(booking.start, -3);
  const free = MOCK_TODAY <= freeUntil;
  const fee = Math.round((booking.total / days) * 100) / 100;
  const signed = ["checked_out", "returned", "completed"].includes(booking.status);

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );

  return (
    <>
      <PageHeader
        title={model ? `${model.make} ${model.model}` : booking.reference}
        crumbs={[{ label: "My rentals", href: "/account/rentals" }, { label: booking.reference }]}
        description={<StatusTag status={booking.status} />}
        actions={upcoming ? <CancelRental reference={booking.reference} free={free} freeUntil={freeUntil} fee={fee} /> : undefined}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Details">
            <dl className="divide-y divide-line">
              {row("Reference", booking.reference)}
              {row("Dates", `${formatDate(booking.start)} to ${formatDate(booking.end)} (${days} days)`)}
              {row("Pickup location", branch ? `${branch.name}, ${branch.address}` : "")}
              {row("Protection", ins ? `${ins.name} · ${formatPrice(ins.deductible)} deductible` : booking.insurance)}
              {row("Add-ons", booking.addOnIds.length ? booking.addOnIds.map((id) => addOns.find((a) => a.id === id)?.name ?? id).join(", ") : "None")}
              {row("Deposit", <>{formatPrice(booking.deposit)} <StatusTag status={booking.depositStatus} /></>)}
              {row("Total", formatPrice(booking.total))}
            </dl>
          </Panel>
          <Panel title="Pickup instructions">
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>Bring your driving licence (with motorcycle endorsement) and a payment card in your name.</li>
              <li>Show the pickup pass below at the counter{branch ? ` (${branch.hours})` : ""}.</li>
              <li>Sign the rental agreement and complete the walk-around with our team.</li>
              <li>Gear up and ride. Return by the end date; fuel level should match pickup.</li>
            </ol>
            <p className="mt-3 text-sm">Rental agreement: <StatusTag status={signed ? "completed" : "pending"} label={signed ? "Signed" : "Sign at pickup"} /></p>
          </Panel>
        </div>
        <Panel title="Pickup pass" description="Show at the counter">
          <div className="flex justify-center py-2"><QrPass reference={booking.reference} /></div>
          <p className="mt-3 text-center text-xs text-muted">
            {upcoming ? (free ? `Free cancellation until ${formatDate(freeUntil)}.` : "Free cancellation window has ended.") : "This rental is no longer upcoming."}
          </p>
        </Panel>
      </div>
    </>
  );
}
