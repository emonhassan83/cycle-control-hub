import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { StockClient } from "@/components/business/StockClient";
import { PageHeader } from "@/components/portal/ui";
import { getBranches, getProducts } from "@/lib/data/catalog";
import { getStockLevels } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Parts & stock" };

export default async function StockPage() {
  const { user, branchScope } = await getBizScope();
  const [levels, allBranches, products] = await Promise.all([getStockLevels(branchScope), getBranches(), getProducts()]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);
  const rows = levels.flatMap((l) => {
    const p = products.find((x) => x.id === l.productId);
    const b = branches.find((x) => x.id === l.branchId);
    if (!p || !b) return [];
    return [{ key: `${l.productId}|${l.branchId}`, productId: p.id, name: p.name, sku: p.sku, branchId: b.id, branchName: b.city, onHand: l.onHand, reserved: l.reserved, reorderPoint: l.reorderPoint }];
  });

  return (
    <>
      <PageHeader title="Parts & stock" description="Per-branch stock. Available is on hand minus reserved; highlighted rows are at or below the reorder point." />
      <StockClient
        rows={rows}
        branches={branches.map((b) => ({ value: b.id, label: b.city }))}
        products={products.map((p) => ({ value: p.id, label: p.name }))}
      />
    </>
  );
}
