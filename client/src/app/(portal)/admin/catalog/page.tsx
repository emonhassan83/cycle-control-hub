import { CatalogManager } from "@/components/admin/CatalogManager";
import { PageHeader } from "@/components/portal/ui";
import { getCatalog } from "@/lib/data/admin";

export const metadata = { title: "Catalog" };

export default async function CatalogPage() {
  const { makes, models, categories, brands } = await getCatalog();
  return (
    <>
      <PageHeader title="Catalog" description="Master data used for fitment, listings and the parts storefront. Items that are in use cannot be deleted." />
      <CatalogManager makes={makes} models={models} categories={categories} brands={brands} />
    </>
  );
}
