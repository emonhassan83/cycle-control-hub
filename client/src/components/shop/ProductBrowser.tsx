"use client";

import { useId, useMemo, useState } from "react";
import { Drawer } from "antd";
import { Bike, PackageSearch, SlidersHorizontal } from "lucide-react";
import { ProductCard } from "@/components/commerce/cards";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { cn, fitsVehicle, formatPrice, vehicleLabel } from "@/lib/utils";
import { selectVehicle, selectVehicleSel } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { Brand, Category, Make, Product } from "@/types";

type Sort = "featured" | "price-asc" | "price-desc" | "rating" | "newest";

const sorts: { value: Sort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest" },
];

const priceBuckets = [
  { id: "u50", label: "Under $50", test: (p: number) => p < 50 },
  { id: "50-150", label: "$50 – $150", test: (p: number) => p >= 50 && p < 150 },
  { id: "150-400", label: "$150 – $400", test: (p: number) => p >= 150 && p < 400 },
  { id: "400+", label: "$400 and up", test: (p: number) => p >= 400 },
];

interface Filters {
  brands: string[];
  categories: string[];
  prices: string[];
  origin: "all" | "oem" | "aftermarket";
  inStock: boolean;
}

const emptyFilters: Filters = { brands: [], categories: [], prices: [], origin: "all", inStock: false };

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b border-line py-5 first:pt-0 last:border-b-0">
      <legend className="eyebrow mb-3 text-ink">{title}</legend>
      <div className="grid gap-2.5">{children}</div>
    </fieldset>
  );
}

function Check({ id, label, count, checked, onChange }: { id: string; label: string; count?: number; checked: boolean; onChange: () => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input id={id} type={"checkbox"} checked={checked} onChange={onChange} className="h-4 w-4 accent-[#16181c]" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="tabular text-xs text-muted">{count}</span>}
    </label>
  );
}

/**
 * Product grid with filters (brand, category, price, origin, availability), sort and the
 * "Fits my bike" toggle. Vehicle-dependent bits read the persisted store on the client.
 */
export function ProductBrowser({
  products,
  brands,
  categories,
  makes,
  showCategoryFilter = false,
  showBrandFilter = true,
  emptyHint = "Try removing a filter or searching for something else.",
}: {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  makes: Make[];
  showCategoryFilter?: boolean;
  showBrandFilter?: boolean;
  emptyHint?: string;
}) {
  const uid = useId();
  const dispatch = useAppDispatch();
  const vehicle = useAppSelector(selectVehicleSel);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<Sort>("featured");
  const [fitsOnly, setFitsOnly] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [changing, setChanging] = useState(false);

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const brandFacets = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => counts.set(p.brandId, (counts.get(p.brandId) ?? 0) + 1));
    return [...counts.entries()].map(([id, n]) => ({ brand: brandMap.get(id), n })).filter((f) => f.brand).sort((a, b) => a.brand!.name.localeCompare(b.brand!.name));
  }, [products, brandMap]);

  const catFacets = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1));
    return [...counts.entries()].map(([id, n]) => ({ cat: catMap.get(id), n })).filter((f) => f.cat);
  }, [products, catMap]);

  const results = useMemo(() => {
    const list = products.filter((p) => {
      if (filters.brands.length && !filters.brands.includes(p.brandId)) return false;
      if (filters.categories.length && !filters.categories.includes(p.categoryId)) return false;
      if (filters.prices.length && !priceBuckets.some((b) => filters.prices.includes(b.id) && b.test(p.price))) return false;
      if (filters.origin !== "all" && p.origin !== filters.origin) return false;
      if (filters.inStock && (p.stock === "out_of_stock" || p.stock === "backorder")) return false;
      if (fitsOnly && vehicle && !fitsVehicle(p.fitment, vehicle)) return false;
      return true;
    });
    const idx = new Map(products.map((p, i) => [p.id, i]));
    const rank = (p: Product) => (p.badges.includes("best_seller") ? 0 : 1);
    switch (sort) {
      case "price-asc":
        return list.sort((a, b) => a.price - b.price);
      case "price-desc":
        return list.sort((a, b) => b.price - a.price);
      case "rating":
        return list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      case "newest":
        return list.sort((a, b) => Number(b.badges.includes("new")) - Number(a.badges.includes("new")) || idx.get(b.id)! - idx.get(a.id)!);
      default:
        return list.sort((a, b) => rank(a) - rank(b) || b.reviewCount - a.reviewCount);
    }
  }, [products, filters, sort, fitsOnly, vehicle]);

  const activeCount =
    filters.brands.length + filters.categories.length + filters.prices.length + (filters.origin !== "all" ? 1 : 0) + (filters.inStock ? 1 : 0);

  const filterPanel = (prefix: string) => (
    <div>
      {showCategoryFilter && catFacets.length > 1 && (
        <FilterGroup title="Category">
          {catFacets.map(({ cat, n }) => (
            <Check key={cat!.id} id={`${prefix}-cat-${cat!.id}`} label={cat!.name} count={n} checked={filters.categories.includes(cat!.id)} onChange={() => setFilters((f) => ({ ...f, categories: toggle(f.categories, cat!.id) }))} />
          ))}
        </FilterGroup>
      )}
      {showBrandFilter && brandFacets.length > 1 && (
        <FilterGroup title="Brand">
          {brandFacets.map(({ brand, n }) => (
            <Check key={brand!.id} id={`${prefix}-brand-${brand!.id}`} label={brand!.name} count={n} checked={filters.brands.includes(brand!.id)} onChange={() => setFilters((f) => ({ ...f, brands: toggle(f.brands, brand!.id) }))} />
          ))}
        </FilterGroup>
      )}
      <FilterGroup title="Price">
        {priceBuckets.map((b) => (
          <Check key={b.id} id={`${prefix}-price-${b.id}`} label={b.label} checked={filters.prices.includes(b.id)} onChange={() => setFilters((f) => ({ ...f, prices: toggle(f.prices, b.id) }))} />
        ))}
      </FilterGroup>
      <FilterGroup title="Origin">
        {(["all", "oem", "aftermarket"] as const).map((o) => (
          <label key={o} htmlFor={`${prefix}-origin-${o}`} className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input id={`${prefix}-origin-${o}`} type="radio" name={`${prefix}-origin`} checked={filters.origin === o} onChange={() => setFilters((f) => ({ ...f, origin: o }))} className="h-4 w-4 accent-[#16181c]" />
            {o === "all" ? "All" : o === "oem" ? "OEM (factory original)" : "Aftermarket"}
          </label>
        ))}
      </FilterGroup>
      <FilterGroup title="Availability">
        <Check id={`${prefix}-stock`} label="In stock only" checked={filters.inStock} onChange={() => setFilters((f) => ({ ...f, inStock: !f.inStock }))} />
      </FilterGroup>
      {activeCount > 0 && (
        <button type="button" className="mt-2 text-xs font-semibold uppercase tracking-[0.1em] text-brass-strong underline-offset-2 hover:underline" onClick={() => setFilters(emptyFilters)}>
          Clear all filters ({activeCount})
        </button>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
      <aside className="hidden lg:block" aria-label="Filters">
        {filterPanel(`${uid}d`)}
      </aside>

      <div className="min-w-0">
        {/* vehicle bar */}
        <div className="mb-5 rounded-md border border-line bg-bone p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm">
              <Bike className="h-4 w-4 text-brass-strong" aria-hidden="true" />
              {vehicle ? (
                <>
                  Shopping for <strong>{vehicleLabel(vehicle)}</strong>
                </>
              ) : (
                <span className="text-muted">Add your bike to see what fits.</span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="text-xs font-semibold uppercase tracking-[0.1em] text-brass-strong underline-offset-2 hover:underline" aria-expanded={changing} onClick={() => setChanging((v) => !v)}>
                {vehicle ? "Change bike" : "Select bike"}
              </button>
              {vehicle && (
                <button type="button" className="text-xs text-muted underline-offset-2 hover:underline" onClick={() => { dispatch(selectVehicle(null)); setFitsOnly(false); }}>
                  Clear
                </button>
              )}
              <label className={cn("flex items-center gap-2 text-sm font-semibold", !vehicle && "opacity-50")}>
                <input type="checkbox" role="switch" disabled={!vehicle} checked={fitsOnly && !!vehicle} onChange={(e) => setFitsOnly(e.target.checked)} className="h-4 w-4 accent-[#16181c]" />
                Fits my bike
              </label>
            </div>
          </div>
          {changing && (
            <div className="mt-4">
              <VehicleSelector makes={makes} navigate={false} submitLabel="Update" />
            </div>
          )}
        </div>

        {/* toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" role="status" aria-live="polite">
            <strong className="tabular text-ink">{results.length}</strong> product{results.length === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setDrawer(true)}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Filters{activeCount ? ` (${activeCount})` : ""}
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Sort</span>
              <select className="field-light h-9 py-0 text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                {sorts.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {results.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-8 w-8" />}
            title="No products match"
            description={emptyHint}
            action={
              <Button variant="outline" onClick={() => { setFilters(emptyFilters); setFitsOnly(false); }}>
                Reset filters
              </Button>
            }
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {results.map((p) => {
              const fits = vehicle ? fitsVehicle(p.fitment, vehicle) : false;
              return (
                <li key={p.id} className="min-w-0">
                  <ProductCard
                    product={p}
                    brand={brandMap.get(p.brandId)}
                    fitsLabel={vehicle && fits ? (p.fitment === "universal" ? "Universal fit" : `Fits your ${vehicleLabel(vehicle)}`) : undefined}
                    className={cn("h-full", vehicle && !fits && "opacity-70")}
                  />
                  {vehicle && !fits && <p className="mt-1.5 text-xs text-muted">Doesn&apos;t fit your {vehicleLabel(vehicle)}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-8 text-xs text-muted">Prices shown in USD. Free shipping on orders over {formatPrice(99)}.</p>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} placement="left" title="Filters" size={320} footer={<Button className="w-full" onClick={() => setDrawer(false)}>Show {results.length} products</Button>}>
        {filterPanel(`${uid}m`)}
      </Drawer>
    </div>
  );
}
