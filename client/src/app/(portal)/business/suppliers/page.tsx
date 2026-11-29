import type { Metadata } from "next";
import { SuppliersClient } from "@/components/business/SuppliersClient";
import { PageHeader } from "@/components/portal/ui";
import { getSuppliersView } from "@/lib/data/business";

export const metadata: Metadata = { title: "Suppliers & POs" };

export default async function SuppliersPage() {
  const { suppliers, pos, products, branches } = await getSuppliersView();
  return (
    <>
      <PageHeader title="Suppliers & purchase orders" description="Who you buy from and what is on order. Receiving a purchase order adds the stock to the branch." />
      <SuppliersClient suppliers={suppliers} pos={pos} products={products} branches={branches} />
    </>
  );
}
