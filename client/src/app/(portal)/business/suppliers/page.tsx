import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { SuppliersClient } from "@/components/business/SuppliersClient";
import { PageHeader } from "@/components/portal/ui";
import { getProducts } from "@/lib/data/catalog";
import { getPurchaseOrders } from "@/lib/data/business";
import { getSuppliers } from "@/lib/data/ops";

export const metadata: Metadata = { title: "Suppliers & POs" };

export default async function SuppliersPage() {
  const { scope } = await getBizScope();
  const [suppliers, pos, products] = await Promise.all([getSuppliers(scope), getPurchaseOrders(scope), getProducts()]);
  const rows = pos
    .map((p) => ({
      id: p.id,
      number: p.number,
      supplierName: suppliers.find((s) => s.id === p.supplierId)?.name ?? "Unknown supplier",
      itemsSummary: p.items.map((i) => `${i.quantity} x ${i.name}`).join(", "),
      total: p.total,
      status: p.status,
      eta: p.eta,
    }))
    .sort((a, b) => b.number.localeCompare(a.number));

  return (
    <>
      <PageHeader title="Suppliers & purchase orders" description="Who you buy from and what is on order." />
      <SuppliersClient
        suppliers={suppliers.map(({ id, name, contact, email, leadTimeDays, openPOs }) => ({ id, name, contact, email, leadTimeDays, openPOs }))}
        pos={rows}
        products={products.map((p) => ({ value: p.id, label: p.name, cost: Math.round(p.price * 0.6) }))}
      />
    </>
  );
}
