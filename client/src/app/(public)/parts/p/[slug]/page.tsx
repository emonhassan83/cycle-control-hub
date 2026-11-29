import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/commerce/cards";
import { Reveal } from "@/components/motion/Reveal";
import { PageIntro } from "@/components/layout/PageIntro";
import { Badge, Price, Rating, StockBadge } from "@/components/ui/primitives";
import { FitmentPanel } from "@/components/shop/FitmentPanel";
import { ProductBuyBox } from "@/components/shop/ProductBuyBox";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { ReviewList, ReviewSummary, WriteReviewButton } from "@/components/shop/Reviews";
import { getBrands, getCategories, getMakes, getProductBySlug, getProducts, getReviewSummary, getReviews } from "@/lib/data/catalog";
import { getSession } from "@/lib/session";
import { titleCase } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  return { title: p.name, description: p.description };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [brands, categories, makes, reviews, summary, session, all] = await Promise.all([
    getBrands(),
    getCategories(),
    getMakes(),
    getReviews(product.id),
    getReviewSummary(product.id),
    getSession(),
    getProducts(),
  ]);
  const brand = brands.find((b) => b.id === product.brandId);
  const category = categories.find((c) => c.id === product.categoryId);
  const related = all.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 4);
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const saving = product.compareAtPrice ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;

  return (
    <>
      <PageIntro
        size="sm"
        eyebrow={brand?.name}
        title={product.name}
        crumbs={[
          { label: "Parts & gear", href: "/parts" },
          ...(category ? [{ label: category.name, href: `/parts/category/${category.slug}` }] : []),
          { label: product.name },
        ]}
      />

      <section className="py-10 lg:py-16">
        <div className="container-page grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
          <Reveal>
            <ProductGallery mediaKey={product.media} name={product.name} />
          </Reveal>

          <Reveal delay={0.08}>
            <div className="flex flex-wrap items-center gap-2">
              {brand && (
                <Link href={`/parts/brand/${brand.slug}`} className="eyebrow text-brass-strong hover:underline">{brand.name}</Link>
              )}
              <Badge>{product.origin === "oem" ? "OEM" : "Aftermarket"}</Badge>
              {product.badges.includes("best_seller") && <Badge tone="brass">Best seller</Badge>}
              {product.badges.includes("new") && <Badge tone="dark">New</Badge>}
            </div>
            <p className="mt-3 text-sm text-muted">SKU <span className="tabular font-semibold text-ink">{product.sku}</span></p>
            <div className="mt-3">
              <a href="#reviews" className="inline-block">{summary.count > 0 ? <Rating value={summary.average} count={summary.count} /> : <span className="text-sm text-muted">No reviews yet</span>}</a>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Price amount={product.price} compareAt={product.compareAtPrice} size="lg" />
              {saving > 0 && <Badge tone="signal">Save {saving}%</Badge>}
              <StockBadge state={product.stock} />
            </div>
            <p className="mt-5 leading-relaxed text-ink/80">{product.description}</p>

            <div className="mt-6">
              <FitmentPanel fitment={product.fitment} makes={makes} />
            </div>

            <div className="mt-8">
              <ProductBuyBox product={product} brand={brand} />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Fitment & specs */}
      <section className="bg-bone py-14 lg:py-20">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-2">
          <div>
            <h2 className="display text-3xl sm:text-4xl">Fitment</h2>
            {product.fitment === "universal" ? (
              <p className="mt-4 text-muted">Universal fit. Compatible with all motorcycles.</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-md border border-line bg-white" data-lenis-prevent>
                <table className="w-full text-left text-sm">
                  <thead className="bg-paper text-xs uppercase tracking-[0.1em] text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Make</th>
                      <th scope="col" className="px-4 py-3">Model</th>
                      <th scope="col" className="px-4 py-3">Years</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {product.fitment.map((f) => (
                      <tr key={`${f.make}-${f.model}-${f.yearFrom}`}>
                        <td className="px-4 py-3 font-semibold">{f.make}</td>
                        <td className="px-4 py-3">{f.model}</td>
                        <td className="tabular px-4 py-3">{f.yearFrom === f.yearTo ? f.yearFrom : `${f.yearFrom} – ${f.yearTo}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div>
            <h2 className="display text-3xl sm:text-4xl">Specifications</h2>
            <dl className="mt-4 divide-y divide-line rounded-md border border-line bg-white text-sm">
              {[["Brand", brand?.name ?? ""], ["SKU", product.sku], ["Type", titleCase(product.origin)], ...Object.entries(product.specs)].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[40%_1fr] gap-3 px-4 py-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="scroll-mt-24 py-14 lg:py-20">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="display text-3xl sm:text-4xl">Rider reviews</h2>
            <WriteReviewButton productName={product.name} targetId={product.id} signedIn={Boolean(session)} path={`/parts/p/${product.slug}`} />
          </div>
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[360px_1fr] lg:gap-16">
            <ReviewSummary rating={summary.average} count={summary.count} distribution={summary.distribution} />
            <ReviewList reviews={reviews} />
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-line py-14 lg:py-20">
          <div className="container-page">
            <h2 className="display text-3xl sm:text-4xl">More {category?.name.toLowerCase() ?? "like this"}</h2>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {related.map((p) => (
                <li key={p.id} className="min-w-0">
                  <ProductCard product={p} brand={brandMap.get(p.brandId)} className="h-full" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
