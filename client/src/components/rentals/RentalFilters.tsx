"use client";

import { useRouter } from "next/navigation";
import { cn, titleCase } from "@/lib/utils";
import { addDays } from "./dates";
import { useToday } from "./useToday";

export interface RentalFilterValues {
  location: string;
  category: string;
  start: string;
  end: string;
  sort: string;
}

/** Filter bar for /rentals. State lives in the URL; every change navigates. */
export function RentalFilters({
  current,
  branches,
  categories,
}: {
  current: RentalFilterValues;
  branches: { slug: string; label: string }[];
  categories: string[];
}) {
  const router = useRouter();
  const today = useToday();

  function go(patch: Partial<RentalFilterValues>) {
    const next = { ...current, ...patch };
    const qs = new URLSearchParams();
    (Object.keys(next) as (keyof RentalFilterValues)[]).forEach((k) => {
      if (next[k]) qs.set(k, next[k]);
    });
    const s = qs.toString();
    router.push(s ? `/rentals?${s}` : "/rentals", { scroll: false });
  }

  const dirty = Boolean(current.location || current.category || current.start || current.end);

  return (
    <div className="rounded-md border border-line bg-white p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <label htmlFor="f-location" className="eyebrow mb-1.5 block text-muted">Pickup location</label>
          <select id="f-location" className="field-light w-full" value={current.location} onChange={(e) => go({ location: e.target.value })}>
            <option value="">All locations</option>
            {branches.map((b) => <option key={b.slug} value={b.slug}>{b.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="f-start" className="eyebrow mb-1.5 block text-muted">Pickup</label>
          <input
            id="f-start"
            type="date"
            className="field-light w-full"
            value={current.start}
            min={today ? addDays(today, 0) : undefined}
            onChange={(e) => go({ start: e.target.value, end: current.end && e.target.value > current.end ? e.target.value : current.end })}
          />
        </div>
        <div>
          <label htmlFor="f-end" className="eyebrow mb-1.5 block text-muted">Return</label>
          <input
            id="f-end"
            type="date"
            className="field-light w-full"
            value={current.end}
            min={current.start || (today ? addDays(today, 0) : undefined)}
            onChange={(e) => go({ end: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="f-sort" className="eyebrow mb-1.5 block text-muted">Sort by</label>
          <select id="f-sort" className="field-light w-full" value={current.sort} onChange={(e) => go({ sort: e.target.value })}>
            <option value="">Top rated</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
        {["", ...categories].map((c) => {
          const active = current.category === c;
          return (
            <button
              key={c || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => go({ category: c })}
              className={cn(
                "h-9 rounded-full border px-4 text-xs font-bold uppercase tracking-[0.1em] transition-colors",
                active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink",
              )}
            >
              {c ? titleCase(c) : "All styles"}
            </button>
          );
        })}
        {dirty && (
          <button
            type="button"
            onClick={() => router.push("/rentals", { scroll: false })}
            className="ml-auto text-xs font-semibold underline underline-offset-2 hover:text-brass-strong"
          >
            Reset filters
          </button>
        )}
      </div>
    </div>
  );
}
