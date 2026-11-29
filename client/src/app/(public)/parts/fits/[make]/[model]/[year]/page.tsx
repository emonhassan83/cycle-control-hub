import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { SelectVehicleButton } from "@/components/shop/SelectVehicleButton";
import { getBrands, getCategories, getMakes, getProductsForVehicle, resolveVehicle } from "@/lib/data/catalog";
import { slugify, vehicleLabel } from "@/lib/utils";

type Params = Promise<{ make: string; model: string; year: string }>;

export async function generateStaticParams() {
  const makes = await getMakes();
  return makes.flatMap((mk) => mk.models.flatMap((md) => md.years.map((y) => ({ make: mk.slug, model: slugify(md.name), year: String(y) }))));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { make, model, year } = await params;
  const v = await resolveVehicle(make, model, year);
  if (!v) return { title: "Vehicle not found" };
  return {
    title: `Parts & Accessories for ${vehicleLabel(v)}`,
    description: `Parts, gear and accessories confirmed to fit your ${vehicleLabel(v)}. OEM and aftermarket.`,
  };
}

export default async function FitmentPage({ params }: { params: Params }) {
  const { make, model, year } = await params;
  const vehicle = await resolveVehicle(make, model, year);
  if (!vehicle) notFound();

  const [products, categories, brands] = await Promise.all([getProductsForVehicle(vehicle), getCategories(), getBrands()]);
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const label = vehicleLabel(vehicle);

  const specific = products.filter((p) => p.fitment !== "universal");
  const universal = products.filter((p) => p.fitment === "universal");
  const groups = categories
    .map((c) => ({ category: c, items: specific.filter((p) => p.categoryId === c.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageIntro
        eyebrow="Shop by your bike"
        title={<>Parts &amp; accessories for {label}</>}
        description={`${specific.length} model-specific and ${universal.length} universal item${universal.length === 1 ? "" : "s"} confirmed to fit.`}
        crumbs={[{ label: "Parts & gear", href: "/parts" }, { label: vehicle.make }, { label }]}
        size="md"
      >
        <div className="flex flex-wrap gap-3">
          <SelectVehicleButton vehicle={vehicle} />
          <ButtonLink href="/account/garage" size="lg">Save to My Garage <ArrowRight className="h-4 w-4" /></ButtonLink>
        </div>
      </PageIntro>

      <section className="py-14 lg:py-20">
        <div className="container-page grid gap-14">
          {groups.length > 0 && (
            <nav aria-label="Categories for this bike" className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <a key={g.category.id} href={`#cat-${g.category.slug}`} className="rounded-sm border border-line px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] hover:border-ink">
                  {g.category.name} <span className="tabular text-muted">{g.items.length}</span>
                </a>
              ))}
              {universal.length > 0 && (
                <a href="#universal" className="rounded-sm border border-line px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] hover:border-ink">
                  Universal fit <span className="tabular text-muted">{universal.length}</span>
                </a>
              )}
            </nav>
          )}

          {groups.map((g) => (
            <div key={g.category.id} id={`cat-${g.category.slug}`} className="scroll-mt-28">
              <Reveal>
                <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-3">
                  <h2 className="display text-3xl sm:text-4xl">{g.category.name} <span className="tabular text-xl text-muted">({g.items.length})</span></h2>
                  <Link href={`/parts/category/${g.category.slug}`} className="text-xs font-bold uppercase tracking-[0.12em] text-brass-strong hover:underline">View all</Link>
                </div>
              </Reveal>
              <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {g.items.map((p) => (
                  <li key={p.id} className="min-w-0">
                    <ProductCard product={p} brand={brandMap.get(p.brandId)} fitsLabel={`Fits your ${label}`} className="h-full" />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {universal.length > 0 && (
            <div id="universal" className="scroll-mt-28">
              <Reveal>
                <div className="mb-6 border-b border-line pb-3">
                  <h2 className="display text-3xl sm:text-4xl">Universal fit <span className="tabular text-xl text-muted">({universal.length})</span></h2>
                  <p className="mt-1 text-sm text-muted">Works with every motorcycle, including yours.</p>
                </div>
              </Reveal>
              <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {universal.map((p) => (
                  <li key={p.id} className="min-w-0">
                    <ProductCard product={p} brand={brandMap.get(p.brandId)} fitsLabel="Universal fit" className="h-full" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {products.length === 0 && (
            <p className="rounded-md border border-dashed border-line p-10 text-center text-muted">
              We&apos;re still adding parts for this bike. Browse <Link className="font-semibold text-ink underline" href="/parts">all parts &amp; gear</Link>.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
