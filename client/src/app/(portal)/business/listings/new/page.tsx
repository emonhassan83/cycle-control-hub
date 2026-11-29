import type { Metadata } from "next";
import { ListingForm } from "@/components/business/ListingForm";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getMotorcycles } from "@/lib/data/catalog";
import { getInventoryUnits, lookups } from "@/lib/data/ops";

export const metadata: Metadata = { title: "New listing" };

export default async function NewListingPage() {
  const { scope } = await getBizScope();
  const [units, models] = await Promise.all([getInventoryUnits(scope), getMotorcycles()]);
  const sellable = units
    .filter((u) => u.purpose !== "rental" && u.status !== "sold" && u.status !== "retired")
    .map((u) => {
      const m = lookups.model(u.modelId);
      return { value: u.id, label: `${m ? `${m.make} ${m.model}` : u.modelId} · ${u.plate} · ${lookups.branch(u.branchId)?.city}` };
    });

  return (
    <>
      <PageHeader title="New listing" description="Publish a motorcycle for sale." crumbs={[{ label: "Sales listings", href: "/business/listings" }, { label: "New" }]} />
      <Panel className="max-w-3xl">
        <ListingForm units={sellable} models={models.map((m) => ({ value: m.id, label: `${m.year} ${m.make} ${m.model}` }))} />
      </Panel>
    </>
  );
}
