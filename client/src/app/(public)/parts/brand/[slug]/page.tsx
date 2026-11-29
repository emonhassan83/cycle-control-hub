import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/layout/PageIntro";
import { ProductBrowser } from "@/components/shop/ProductBrowser";
import { getBrandBySlug, getBrands, getCategories, getMakes, getProducts } from "@/lib/data/catalog";

export async function generateStaticParams() {
  return (await getBrands()).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getBrandBySlug(slug);
  if (!brand) return { title: "Brand not found" };
  return { title: `${brand.name} Motorcycle Parts & Gear`, description: `${brand.name}: ${brand.tagline}. Shop the full range at CycleHub.` };
}

export default async function BrandPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const brand = await getBrandBySlug(slug);
  if (!brand) notFound();

  const [all, brands, categories, makes] = await Promise.all([getProducts(), getBrands(), getCategories(), getMakes()]);
  const products = all.filter((p) => p.brandId === brand.id);

  return (
    <>
      <PageIntro
        eyebrow="Brand"
        title={brand.name}
        description={`${brand.tagline}. ${products.length} product${products.length === 1 ? "" : "s"} available.`}
        crumbs={[{ label: "Parts & gear", href: "/parts" }, { label: "Brands" }, { label: brand.name }]}
        size="sm"
      />
      <section className="py-10 lg:py-14">
        <div className="container-page">
          <ProductBrowser products={products} brands={brands} categories={categories} makes={makes} showCategoryFilter showBrandFilter={false} />
        </div>
      </section>
    </>
  );
}
