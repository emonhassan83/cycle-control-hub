import { CatalogManager } from "@/components/admin/CatalogManager";
import { PageHeader } from "@/components/portal/ui";
import { getBrands, getCategories, getMakes, getMotorcycles } from "@/lib/data/catalog";

export const metadata = { title: "Catalog" };

export default async function CatalogPage() {
  const [makes, motorcycles, categories, brands] = await Promise.all([getMakes(), getMotorcycles(), getCategories(), getBrands()]);
  return (
    <>
      <PageHeader title="Catalog" description="Master data used for fitment, listings and the parts storefront. Changes are local in Phase 1." />
      <CatalogManager makes={makes} motorcycles={motorcycles} categories={categories} brands={brands} />
    </>
  );
}
