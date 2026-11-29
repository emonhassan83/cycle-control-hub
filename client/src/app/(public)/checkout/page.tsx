import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { PageIntro } from "@/components/layout/PageIntro";
import { getBranches } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Secure checkout for parts, gear, rental deposits and services.",
  robots: { index: false },
};

export default async function CheckoutPage() {
  const branches = await getBranches();
  return (
    <>
      <PageIntro size="sm" eyebrow="Checkout" title="Almost there" crumbs={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <section className="py-10 lg:py-14">
        <div className="container-page">
          <CheckoutView branches={branches} />
        </div>
      </section>
    </>
  );
}
