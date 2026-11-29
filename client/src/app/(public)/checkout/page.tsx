import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { PageIntro } from "@/components/layout/PageIntro";
import { getProfile } from "@/lib/data/account";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Secure checkout for parts and gear.",
  robots: { index: false },
};

export default async function CheckoutPage() {
  await requireUser("/checkout");
  const profile = await getProfile().catch(() => null);
  return (
    <>
      <PageIntro size="sm" eyebrow="Checkout" title="Almost there" crumbs={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <section className="py-10 lg:py-14">
        <div className="container-page">
          <CheckoutView defaultAddress={profile?.defaultAddress ?? undefined} />
        </div>
      </section>
    </>
  );
}
