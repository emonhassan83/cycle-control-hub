import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/commerce/cards";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { PageIntro } from "@/components/layout/PageIntro";
import { Media } from "@/components/media/Media";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/shop/CategoryIcon";
import { ProductBrowser } from "@/components/shop/ProductBrowser";
import { ShopSearch } from "@/components/shop/ShopSearch";
import { getBrands, getCategories, getMakes, getProducts } from "@/lib/data/catalog";
import { titleCase } from "@/lib/utils";
import type { ProductGroup } from "@/types";

export const metadata: Metadata = {
  title: "Parts, Gear & Accessories",
  description: "Shop motorcycle parts, riding gear and accessories by make, model and year. OEM and aftermarket, with fitment you can trust.",
};

const groups: { id: ProductGroup; title: string; blurb: string }[] = [
  { id: "parts", title: "Parts", blurb: "Brakes, tires, filters and everything that keeps it running." },
  { id: "gear", title: "Gear", blurb: "Helmets, jackets, gloves and boots for every season." },
  { id: "accessories", title: "Accessories", blurb: "Luggage, protection and communication upgrades." },
];

export default async function PartsPage({ searchParams }: { searchParams: Promise<{ q?: string; group?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const group = groups.find((g) => g.id === sp.group)?.id;

  const [products, categories, brands, makes] = await Promise.all([getProducts(), getCategories(), getBrands(), getMakes()]);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const brandMap = new Map(brands.map((b) => [b.id, b]));

  if (q || group) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = products.filter((p) => {
      const cat = catMap.get(p.categoryId);
      if (group && cat?.group !== group) return false;
      const hay = `${p.name} ${brandMap.get(p.brandId)?.name ?? ""} ${cat?.name ?? ""} ${p.sku}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    const title = q ? `Results for “${q}”` : titleCase(group!);
    return (
      <>
        <PageIntro
          eyebrow="Parts & gear"
          title={title}
          crumbs={[{ label: "Parts & gear", href: "/parts" }, { label: q ? "Search" : titleCase(group!) }]}
          size="sm"
        >
          <ShopSearch defaultValue={q} />
        </PageIntro>
        <section className="py-10 lg:py-14">
          <div className="container-page">
            <div className="mb-8 flex flex-wrap gap-2" aria-label="Product groups">
              <Link href={q ? `/parts?q=${encodeURIComponent(q)}` : "/parts"} className={`rounded-sm border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] ${!group ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>All</Link>
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/parts?${q ? `q=${encodeURIComponent(q)}&` : ""}group=${g.id}`}
                  className={`rounded-sm border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] ${group === g.id ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
                >
                  {g.title}
                </Link>
              ))}
            </div>
            <ProductBrowser
              key={`${q}|${group ?? ""}`}
              products={matches}
              brands={brands}
              categories={categories}
              makes={makes}
              showCategoryFilter
              emptyHint="Check the spelling, try a broader term, or browse by category."
            />
          </div>
        </section>
      </>
    );
  }

  const featured = [...products].filter((p) => p.badges.includes("best_seller") || p.badges.includes("new")).sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 8);
  const countByCat = new Map<string, number>();
  products.forEach((p) => countByCat.set(p.categoryId, (countByCat.get(p.categoryId) ?? 0) + 1));

  return (
    <>
      {/* Hero */}
      <section className="grain relative overflow-hidden bg-asphalt pb-16 pt-32 text-white lg:pb-24 lg:pt-44">
        <Media mediaKey="scene-workshop" className="opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-r from-asphalt via-asphalt/85 to-asphalt/30" />
        <div className="container-page relative">
          <Reveal>
            <p className="eyebrow mb-4 text-brass">Parts, gear &amp; accessories</p>
            <h1 className="display max-w-4xl text-5xl sm:text-6xl lg:text-7xl">Shop by your bike</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
              Pick your make, model and year and we&apos;ll show only what&apos;s confirmed to fit. OEM and aftermarket, ready to ship.
            </p>
            <div className="mt-8 max-w-3xl">
              <VehicleSelector makes={makes} tone="dark" submitLabel="Shop parts" />
            </div>
            <div className="mt-6 max-w-2xl">
              <ShopSearch />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Categories */}
      <section className="py-16 lg:py-24">
        <div className="container-page grid gap-16">
          {groups.map((g) => {
            const cats = categories.filter((c) => c.group === g.id);
            return (
              <div key={g.id}>
                <Reveal>
                  <SectionHeading
                    eyebrow="Shop by category"
                    title={g.title}
                    description={g.blurb}
                    action={<ButtonLink href={`/parts?group=${g.id}`} variant="outline">All {g.title.toLowerCase()} <ArrowRight className="h-4 w-4" /></ButtonLink>}
                  />
                </Reveal>
                <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {cats.map((c, i) => (
                    <li key={c.id}>
                      <Reveal delay={Math.min(i, 5) * 0.05}>
                        <Link
                          href={`/parts/category/${c.slug}`}
                          className="group flex h-full flex-col gap-4 rounded-md border border-line bg-white p-5 transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(22,24,28,0.35)]"
                        >
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-bone text-brass-strong transition-colors group-hover:bg-brass group-hover:text-ink">
                            <CategoryIcon name={c.icon} className="h-5 w-5" />
                          </span>
                          <span>
                            <span className="block font-bold">{c.name}</span>
                            <span className="text-xs text-muted">{countByCat.get(c.id) ?? 0} products</span>
                          </span>
                        </Link>
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Brands */}
      <section className="bg-bone py-16 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Brands" title="Names riders trust" />
          </Reveal>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {brands.map((b, i) => (
              <li key={b.id}>
                <Reveal delay={Math.min(i, 4) * 0.05}>
                  <Link href={`/parts/brand/${b.slug}`} className="group block rounded-md border border-line bg-white p-5 transition-colors hover:border-ink">
                    <span className="display block text-2xl">{b.name}</span>
                    <span className="mt-1 block text-xs text-muted">{b.tagline}</span>
                  </Link>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Featured */}
      <section className="py-16 lg:py-24">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              eyebrow="Best sellers"
              title={<>Riders&apos; <span className="text-brass-strong">favourites</span></>}
              action={<ButtonLink href="/deals" variant="outline">This week&apos;s deals <ArrowRight className="h-4 w-4" /></ButtonLink>}
            />
          </Reveal>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {featured.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <Reveal delay={Math.min(i, 3) * 0.06} className="h-full">
                  <ProductCard product={p} brand={brandMap.get(p.brandId)} className="h-full" />
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
