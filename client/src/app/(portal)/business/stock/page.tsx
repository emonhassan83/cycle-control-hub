import type { Metadata } from "next";
import { StockClient } from "@/components/business/StockClient";
import { PageHeader } from "@/components/portal/ui";
import { getStock } from "@/lib/data/business";

export const metadata: Metadata = { title: "Parts & stock" };

export default async function StockPage() {
  const { rows, branches, products } = await getStock();
  return (
    <>
      <PageHeader title="Parts & stock" description="Per-branch stock. Available is on hand minus reserved; highlighted rows are at or below the reorder point." />
      <StockClient rows={rows} branches={branches} products={products} />
    </>
  );
}
