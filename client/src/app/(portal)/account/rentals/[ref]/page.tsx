import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelRental } from "@/components/account/CancelRental";
import { QrPass } from "@/components/account/QrPass";
import { PageHeader, Panel, StatusTag } from "@/components/portal/ui";
import { ButtonLink } from "@/components/ui/Button";
import { dollars, toBooking } from "@/lib/api/mappers";
import { getMyBookingByRef } from "@/lib/data/account";
import { requireRole } from "@/lib/session";
import { daysBetween, formatDate, formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ ref: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params;
  return { title: `Rental ${ref}` };
}

export default async function AccountRentalDetailPage({ params }: Props) {
  const { ref } = await params;
  await requireRole("customer", "/account");
  const raw = await getMyBookingByRef(ref);
  if (!raw) notFound();
  const booking = toBooking(raw);
  const model = raw.modelId && typeof raw.modelId === "object" ? raw.modelId : null;
  const branch = raw.branchId && typeof raw.branchId === "object" ? raw.branchId : null;
  const days = Math.max(1, daysBetween(booking.start, booking.end));
  const upcoming = booking.status === "confirmed" || booking.status === "pending_payment";
  const signed = ["checked_out", "returned", "completed"].includes(booking.status);
  const addOns = (raw.addOns ?? []) as { name?: string; code: string }[];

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
        actions={
          upcoming ? (
            <>
              {booking.status === "pending_payment" && raw.paymentId && <ButtonLink href={`/checkout/pay/${raw.paymentId}`} variant="brass">Pay now</ButtonLink>}
              <CancelRental id={booking.id} reference={booking.reference} />
            </>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Details">
            <dl className="divide-y divide-line">
              {row("Reference", booking.reference)}
              {row("Dates", `${formatDate(booking.start)} to ${formatDate(booking.end)} (${days} day${days === 1 ? "" : "s"})`)}
              {row("Pickup location", branch ? `${branch.name}, ${branch.address}` : "")}
              {row("Pickup time", raw.pickupTime ?? "")}
              {row("Protection", booking.insurance === "premium" ? "Premium" : "Basic")}
              {row("Add-ons", addOns.length ? addOns.map((a) => a.name ?? a.code).join(", ") : "None")}
              {row("Mileage", raw.pricing?.mileageLimit ? `${raw.pricing.mileageLimit.toLocaleString()} mi included` : "")}
              {row("Deposit", <>{formatPrice(booking.deposit)} <StatusTag status={booking.depositStatus} /></>)}
              {row("Total", formatPrice(dollars(raw.pricing?.total)))}
            </dl>
          </Panel>
          <Panel title="Pickup instructions">
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>Bring your driving licence (with motorcycle endorsement) and a payment card in your name.</li>
              <li>Show the pickup pass at the counter{branch?.hours ? ` (${branch.hours})` : ""}.</li>
              <li>Sign the rental agreement and complete the walk-around with the team.</li>
              <li>Gear up and ride. Return by the end date; fuel level should match pickup.</li>
            </ol>
            <p className="mt-3 text-sm">
              Rental agreement: <StatusTag status={signed ? "completed" : "pending"} label={signed ? "Signed" : "Sign at pickup"} />
            </p>
          </Panel>
        </div>
        <Panel title="Pickup pass" description="Show at the counter">
          <div className="flex justify-center py-2"><QrPass reference={booking.reference} /></div>
        </Panel>
      </div>
    </>
  );
}
