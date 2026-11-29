import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, Clock, Mail, PackageCheck } from "lucide-react";
import { ClearCart } from "@/components/checkout/ClearCart";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { getMyPayment, getOrdersForPayment } from "@/lib/data/account";
import { requireUser } from "@/lib/session";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default async function CheckoutSuccessPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const { payment: paymentId } = await searchParams;
  await requireUser(`/checkout/success${paymentId ? `?payment=${paymentId}` : ""}`);
  const payment = paymentId ? await getMyPayment(paymentId) : null;
  const orders = paymentId && payment ? await getOrdersForPayment(paymentId) : [];
  const paid = payment?.status === "succeeded";

  const steps = [
    { icon: Mail, title: "Confirmation email", text: "A receipt and order details are on their way to your inbox." },
    { icon: PackageCheck, title: "We prepare your order", text: "Shipping orders leave within 1 business day. Pickups are ready within 2 hours." },
    { icon: CalendarCheck, title: "Track it anytime", text: "Follow status and pickup details from your account." },
  ];

  return (
    <>
      <PageIntro size="sm" eyebrow={paid ? "Order confirmed" : "Order status"} title={paid ? "Thank you, rider" : "Almost done"} />
      <section className="py-14 lg:py-20">
        <div className="container-page max-w-3xl">
          {paid && <ClearCart />}
          <Reveal>
            <div className="rounded-md border border-line bg-white p-8 text-center">
              {!payment ? (
                <>
                  <h2 className="display text-4xl">We could not find that payment</h2>
                  <p className="mt-2 text-muted">Check your orders for the latest status.</p>
                </>
              ) : paid ? (
                <>
                  <CheckCircle2 className="mx-auto h-12 w-12 text-trail" aria-hidden="true" />
                  <h2 className="display mt-4 text-4xl">Payment received</h2>
                  <p className="mt-2 text-muted">{orders.length > 1 ? "Order references" : "Order reference"}</p>
                  {orders.map((o) => (
                    <p key={o.id} className="tabular mt-1 text-3xl font-bold tracking-wide">
                      <Link href={`/account/orders/${o.id}`} className="hover:text-brass-strong">{o.number}</Link>
                    </p>
                  ))}
                  <p className="mt-3 text-sm text-muted">Paid {formatPrice(payment.amount / 100, { cents: true })}</p>
                </>
              ) : (
                <>
                  <Clock className="mx-auto h-12 w-12 text-caution" aria-hidden="true" />
                  <h2 className="display mt-4 text-4xl">Waiting for confirmation</h2>
                  <p className="mt-2 text-muted">Your payment is {payment.status}. This can take a few seconds.</p>
                  <ButtonLink href={`/checkout/success?payment=${payment.id}`} variant="outline" className="mt-4">Refresh status</ButtonLink>
                </>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/account/orders">View my orders</ButtonLink>
                <ButtonLink href="/parts" variant="outline">Keep shopping</ButtonLink>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="eyebrow mb-4 mt-12 text-brass-strong">What happens next</h2>
            <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="rounded-md border border-line bg-white p-5">
                  <s.icon className="h-5 w-5 text-brass-strong" aria-hidden="true" />
                  <p className="mt-3 font-semibold">
                    {i + 1}. {s.title}
                  </p>
                  <p className="mt-1 text-sm text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>
    </>
  );
}
