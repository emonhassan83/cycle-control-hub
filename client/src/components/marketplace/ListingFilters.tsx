"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Drawer } from "antd";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn, formatPrice, titleCase } from "@/lib/utils";

interface Props {
  categories: string[];
  makes: string[];
  count: number;
}

const priceOptions = [10000, 15000, 20000, 25000, 30000];
const mileageOptions = [1000, 5000, 10000, 15000];
const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "mileage", label: "Lowest mileage" },
];
const conditionOptions = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "used", label: "Used & certified" },
];

function useParamUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { params, set, clear: () => router.replace(pathname, { scroll: false }) };
}

const selectCls = "h-11 w-full rounded-sm border border-line bg-white px-3 text-sm focus:border-ink";

function Panel({ categories, makes, idPrefix }: Pick<Props, "categories" | "makes"> & { idPrefix: string }) {
  const { params, set } = useParamUpdater();
  const condition = params.get("condition") ?? "";
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="eyebrow mb-3 text-muted">Condition</legend>
        <div className="flex flex-col gap-2">
          {conditionOptions.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="radio"
                name={`${idPrefix}-condition`}
                checked={condition === o.value}
                onChange={() => set({ condition: o.value || null })}
                className="h-4 w-4 accent-[var(--color-ink)]"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${idPrefix}-category`} className="eyebrow mb-2 block text-muted">Style</label>
        <select id={`${idPrefix}-category`} className={selectCls} value={params.get("category") ?? ""} onChange={(e) => set({ category: e.target.value || null })}>
          <option value="">All styles</option>
          {categories.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-make`} className="eyebrow mb-2 block text-muted">Make</label>
        <select id={`${idPrefix}-make`} className={selectCls} value={params.get("make") ?? ""} onChange={(e) => set({ make: e.target.value || null })}>
          <option value="">All makes</option>
          {makes.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-price`} className="eyebrow mb-2 block text-muted">Max price</label>
        <select id={`${idPrefix}-price`} className={selectCls} value={params.get("maxPrice") ?? ""} onChange={(e) => set({ maxPrice: e.target.value || null })}>
          <option value="">Any price</option>
          {priceOptions.map((p) => <option key={p} value={p}>Up to {formatPrice(p)}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-mileage`} className="eyebrow mb-2 block text-muted">Max mileage</label>
        <select id={`${idPrefix}-mileage`} className={selectCls} value={params.get("maxMileage") ?? ""} onChange={(e) => set({ maxMileage: e.target.value || null })}>
          <option value="">Any mileage</option>
          {mileageOptions.map((p) => <option key={p} value={p}>Under {p.toLocaleString("en-US")} mi</option>)}
        </select>
      </div>
    </div>
  );
}

/** Toolbar (filter button on mobile, chips, sort) + mobile drawer. */
export function ListingFilters({ categories, makes, count }: Props) {
  const { params, set, clear } = useParamUpdater();
  const [open, setOpen] = useState(false);

  const chips: { key: string; label: string }[] = [];
  const c = params.get("condition");
  if (c) chips.push({ key: "condition", label: c === "new" ? "New" : "Used & certified" });
  const cat = params.get("category");
  if (cat) chips.push({ key: "category", label: titleCase(cat) });
  const make = params.get("make");
  if (make) chips.push({ key: "make", label: make });
  const mp = Number(params.get("maxPrice"));
  if (mp) chips.push({ key: "maxPrice", label: `Up to ${formatPrice(mp)}` });
  const mm = Number(params.get("maxMileage"));
  if (mm) chips.push({ key: "maxMileage", label: `Under ${mm.toLocaleString("en-US")} mi` });

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="md" className="lg:hidden" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Filters{chips.length > 0 && ` (${chips.length})`}
        </Button>
        <p className="text-sm text-muted" aria-live="polite">
          <span className="font-semibold text-ink">{count}</span> {count === 1 ? "motorcycle" : "motorcycles"}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="sort" className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Sort</label>
          <select id="sort" className={cn(selectCls, "w-auto min-w-44")} value={params.get("sort") ?? "newest"} onChange={(e) => set({ sort: e.target.value === "newest" ? null : e.target.value })}>
            {sortOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {chips.length > 0 && (
        <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((ch) => (
            <li key={ch.key}>
              <button
                type="button"
                onClick={() => set({ [ch.key]: null })}
                aria-label={`Remove filter ${ch.label}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-white px-3 py-1 text-xs font-semibold hover:bg-ink hover:text-white"
              >
                {ch.label} <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={clear} className="text-xs font-semibold uppercase tracking-[0.08em] text-muted underline underline-offset-4 hover:text-ink">
              Clear all
            </button>
          </li>
        </ul>
      )}

      <Drawer title="Filters" placement="left" open={open} onClose={() => setOpen(false)} size={320} footer={<Button className="w-full" onClick={() => setOpen(false)}>Show {count} results</Button>}>
        <Panel categories={categories} makes={makes} idPrefix="m" />
      </Drawer>
    </>
  );
}

export function FilterSidebar({ categories, makes }: Pick<Props, "categories" | "makes">) {
  return (
    <aside aria-label="Filters" className="hidden lg:block">
      <div className="sticky top-24 rounded-md border border-line bg-white p-5">
        <p className="mb-5 text-sm font-bold uppercase tracking-[0.1em]">Filter</p>
        <Panel categories={categories} makes={makes} idPrefix="d" />
      </div>
    </aside>
  );
}
