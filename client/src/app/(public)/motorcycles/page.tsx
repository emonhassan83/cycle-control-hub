import type { Metadata } from "next";
import { Suspense } from "react";
import { ListingCard } from "@/components/commerce/cards";
import { PageIntro } from "@/components/layout/PageIntro";
import { FilterSidebar, ListingFilters } from "@/components/marketplace/ListingFilters";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { getSaleListings } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Motorcycles for sale",
  description: "New, used and certified motorcycles from trusted CycleHub dealers. Filter by style, make, price and mileage.",
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function MotorcyclesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const condition = one(sp.condition);
  const category = one(sp.category);
  const make = one(sp.make);
  const maxPrice = Number(one(sp.maxPrice)) || 0;
  const maxMileage = Number(one(sp.maxMileage)) || 0;
  const sort = one(sp.sort) ?? "newest";

  // Filters run in the API; the full list is only used to build the filter options.
  const [all, filtered] = await Promise.all([getSaleListings(), getSaleListings({ condition, category, make, maxPrice, maxMileage })]);
  const available = all.filter((r) => r.listing.status === "active" || r.listing.status === "reserved");

  const results = filtered
    .filter((r) => r.listing.status === "active" || r.listing.status === "reserved")
    .filter((r) => !condition || (condition === "new" ? r.listing.condition === "new" : r.listing.condition !== "new"))
    .sort((a, b) => {
      if (sort === "price-asc") return a.listing.price - b.listing.price;
      if (sort === "price-desc") return b.listing.price - a.listing.price;
      if (sort === "mileage") return a.listing.mileage - b.listing.mileage;
      return b.listing.listedAt.localeCompare(a.listing.listedAt);
    });

  const categories = [...new Set(available.map((r) => r.model.category))].sort();
  const makes = [...new Set(available.map((r) => r.model.make))].sort();

  return (
    <>
      <PageIntro
        eyebrow="Marketplace"
        title="Find your next motorcycle"
        description="New, used and certified bikes from vetted dealers. Reserve with a deposit, book a test ride or make an offer."
        crumbs={[{ label: "Motorcycles" }]}
        mediaKey="scene-mountains"
      >
        <ButtonLink href="/motorcycles/finder" variant="brass">Take the bike finder quiz</ButtonLink>
      </PageIntro>

      <div className="container-page grid grid-cols-1 gap-8 py-10 lg:grid-cols-[17rem_1fr] lg:py-14">
        <Suspense fallback={null}>
          <FilterSidebar categories={categories} makes={makes} />
        </Suspense>
        <div className="min-w-0">
          <Suspense fallback={null}>
            <ListingFilters categories={categories} makes={makes} count={results.length} />
          </Suspense>
          {results.length === 0 ? (
            <EmptyState
              className="mt-8"
              title="No motorcycles match those filters"
              description="Try widening your price or mileage, or clear the filters to see everything."
              action={<ButtonLink href="/motorcycles" variant="ink">Clear filters</ButtonLink>}
            />
          ) : (
            <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((r, i) => (
                <Reveal as="li" key={r.listing.id} delay={(i % 3) * 0.06}>
                  <ListingCard listing={r.listing} model={r.model} branch={r.branch} className="h-full" />
                </Reveal>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="h-24" aria-hidden="true" />
    </>
  );
}
