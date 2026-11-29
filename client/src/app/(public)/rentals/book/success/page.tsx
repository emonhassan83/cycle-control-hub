import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock, XCircle } from "lucide-react";
import { PageIntro } from "@/components/layout/PageIntro";
import { ButtonLink } from "@/components/ui/Button";
import { apiOrNull } from "@/lib/api/client";
import { dollars } from "@/lib/api/mappers";
import { requireUser } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Booking status" };

/* eslint-disable @typescript-eslint/no-explicit-any */
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function BookingSuccessPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const paymentId = String(Array.isArray(sp.payment) ? sp.payment[0] : (sp.payment ?? ""));
  await requireUser(`/rentals/book/success?payment=${encodeURIComponent(paymentId)}`);

  const payment: any = /^[a-f0-9]{24}$/i.test(paymentId) ? await apiOrNull<any>(`/me/payments/${paymentId}`) : null;
  const bookingId = payment?.bookingId ? String(typeof payment.bookingId === "object" ? payment.bookingId.id : payment.bookingId) : "";
  const booking = bookingId ? await apiOrNull<any>(`/me/bookings/${bookingId}`) : null;

  const paid = Boolean(booking) && !["pending_payment", "cancelled", "expired"].includes(booking.status);
  const failed = !paid && (["failed", "cancelled", "expired"].includes(payment?.status) || ["cancelled", "expired"].includes(booking?.status));
  const state = paid ? "paid" : failed ? "failed" : "pending";

  return (
    <>
      <PageIntro
        mediaKey="scene-dusk"
        eyebrow="Booking"
        title={paid ? "You're riding" : failed ? "Payment not completed" : "Payment pending"}
        size="sm"
        crumbs={[{ label: "Rentals", href: "/rentals" }, { label: "Booking" }]}
      />
      <section className="py-12 lg:py-16">
        <div className="container-page max-w-3xl">
          {!booking ? (
            <p className="text-muted">
              We couldn&apos;t find that booking. Check <Link className="font-semibold underline" href="/account/rentals">your rentals</Link>.
            </p>
          ) : (
            <>
              <div className={state === "paid" ? "flex items-center gap-3 text-trail" : state === "failed" ? "flex items-center gap-3 text-signal" : "flex items-center gap-3 text-muted"}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-bone">
                  {paid ? <Check className="h-5 w-5" /> : failed ? <XCircle className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                </span>
                <p className="eyebrow">{paid ? "Booking confirmed" : failed ? "Booking not confirmed" : "Awaiting payment"}</p>
              </div>
              <div className="mt-6 rounded-md border border-line bg-white p-6">
                <p className="eyebrow text-muted">Booking reference</p>
                <p className="tabular mt-1 text-3xl font-bold tracking-wider">{booking.reference}</p>
                <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-muted">Motorcycle</dt><dd className="font-semibold">{booking.modelId?.make} {booking.modelId?.model}</dd></div>
                  <div><dt className="text-muted">Pickup &amp; return</dt><dd className="font-semibold">{booking.branchId?.name} · {booking.pickupTime}</dd></div>
                  <div><dt className="text-muted">Dates</dt><dd className="font-semibold">{formatDate(String(booking.start).slice(0, 10))} → {formatDate(String(booking.end).slice(0, 10))}</dd></div>
                  <div><dt className="text-muted">Total</dt><dd className="font-semibold">{formatPrice(dollars(booking.pricing?.total), { cents: true })}</dd></div>
                  <div><dt className="text-muted">Status</dt><dd className="font-semibold capitalize">{String(booking.status).replace(/_/g, " ")}</dd></div>
                  <div><dt className="text-muted">Deposit hold at pickup</dt><dd className="font-semibold">{formatPrice(dollars(booking.deposit))}</dd></div>
                </dl>
              </div>
              <p className="mt-6 text-sm text-muted">
                {paid
                  ? "Bring your motorcycle licence and a card in your name. We verify them at pickup."
                  : failed
                    ? "No charge was made. You can start a new booking."
                    : "We will confirm as soon as the payment settles."}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href={`/account/rentals/${booking.reference}`}>View booking</ButtonLink>
                <ButtonLink href="/rentals" variant="outline">Browse more rentals</ButtonLink>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
