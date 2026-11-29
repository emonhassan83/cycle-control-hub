import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/layout/PageIntro";
import { ProductBrowser } from "@/components/shop/ProductBrowser";
import { getBrands, getCategories, getCategoryBySlug, getMakes, getProducts } from "@/lib/data/catalog";
import { titleCase } from "@/lib/utils";

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: `${category.name} for Motorcycles`,
    description: `Shop ${category.name.toLowerCase()} for your motorcycle. Filter by brand, price and fitment, OEM and aftermarket.`,
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const [all, brands, categories, makes] = await Promise.all([getProducts(), getBrands(), getCategories(), getMakes()]);
  const products = all.filter((p) => p.categoryId === category.id);

  return (
    <>
      <PageIntro
        eyebrow={titleCase(category.group)}
        title={category.name}
        description="Filter by brand, price and origin, or switch on “Fits my bike” to see only what works with your motorcycle."
        crumbs={[{ label: "Parts & gear", href: "/parts" }, { label: titleCase(category.group), href: `/parts?group=${category.group}` }, { label: category.name }]}
        size="sm"
      />
      <section className="py-10 lg:py-14">
        <div className="container-page">
          <ProductBrowser products={products} brands={brands} categories={categories} makes={makes} />
        </div>
      </section>
    </>
  );
}
