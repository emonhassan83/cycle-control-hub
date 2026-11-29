import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayPanel } from "@/components/checkout/PayPanel";
import { PageIntro } from "@/components/layout/PageIntro";
import { ButtonLink } from "@/components/ui/Button";
import { getMyPayment, getPaymentConfig } from "@/lib/data/account";
import { requireUser } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Test payment", robots: { index: false } };

const PURPOSE: Record<string, string> = { order: "Parts and gear order", booking: "Rental booking", work_order: "Service booking", subscription: "Membership" };

export default async function PayPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  await requireUser(`/checkout/pay/${paymentId}`);
  const [payment, config] = await Promise.all([getMyPayment(paymentId), getPaymentConfig()]);
  if (!payment) notFound();

  return (
    <>
      <PageIntro size="sm" eyebrow="Payment" title="Complete your payment" />
      <section className="py-12 lg:py-16">
        <div className="container-page max-w-xl">
          <p className="mb-4 text-sm text-muted">{PURPOSE[payment.purpose] ?? "Payment"}</p>
          {payment.status !== "pending" ? (
            <div className="rounded-md border border-line bg-white p-8">
              <p className="font-semibold">This payment is already {payment.status}.</p>
              <ButtonLink href="/account/orders" className="mt-4">My account</ButtonLink>
            </div>
          ) : config.mode === "stripe" ? (
            <div className="rounded-md border border-line bg-white p-8">
              <p className="font-semibold">Payments are handled by Stripe Checkout.</p>
              <p className="mt-2 text-sm text-muted">Restart the purchase from your cart to open the secure payment page.</p>
              <ButtonLink href="/cart" className="mt-4">Back to cart</ButtonLink>
            </div>
          ) : (
            <PayPanel paymentId={payment.id} purpose={payment.purpose} amount={formatPrice(payment.amount / 100, { cents: true })} />
          )}
        </div>
      </section>
    </>
  );
}
