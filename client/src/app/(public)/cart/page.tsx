import type { Metadata } from "next";
import { CartView } from "@/components/checkout/CartView";
import { PageIntro } from "@/components/layout/PageIntro";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review your parts, gear, rental deposits and services before checkout.",
};

export default function CartPage() {
  return (
    <>
      <PageIntro size="sm" eyebrow="Your cart" title="Ready to roll" crumbs={[{ label: "Cart" }]} />
      <section className="py-12 lg:py-16">
        <div className="container-page">
          <CartView />
        </div>
      </section>
    </>
  );
}
