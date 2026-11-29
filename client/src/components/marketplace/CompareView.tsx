"use client";

import Link from "next/link";
import { useState } from "react";
import { GitCompareArrows, Plus, X } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { cn, formatNumber, formatPrice, titleCase } from "@/lib/utils";
import { clearCompare, COMPARE_LIMIT, selectCompareIds, toggleCompare } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { MotorcycleModel } from "@/types";
import type { ModelOffer } from "./offers";

type Specs = MotorcycleModel["specs"];
interface Row {
  label: string;
  /** Raw comparable value. */
  value: (m: MotorcycleModel) => number | string | boolean;
  display: (m: MotorcycleModel) => string;
  /** Which direction wins; omitted = no "best". */
  best?: "high" | "low";
}

const num = (k: keyof Specs) => (m: MotorcycleModel) => m.specs[k] as number;

const groups: { title: string; rows: Row[] }[] = [
  {
    title: "Engine",
    rows: [
      { label: "Engine", value: (m) => m.specs.engine, display: (m) => m.specs.engine },
      { label: "Power", value: num("powerHp"), display: (m) => `${m.specs.powerHp} hp`, best: "high" },
      { label: "Torque", value: num("torqueNm"), display: (m) => `${m.specs.torqueNm} Nm`, best: "high" },
    ],
  },
  {
    title: "Chassis",
    rows: [
      { label: "Wet weight", value: num("wetWeightKg"), display: (m) => `${m.specs.wetWeightKg} kg`, best: "low" },
      { label: "Seat height", value: num("seatHeightMm"), display: (m) => `${m.specs.seatHeightMm} mm`, best: "low" },
      { label: "Fuel capacity", value: num("fuelCapacityL"), display: (m) => `${m.specs.fuelCapacityL} L`, best: "high" },
      { label: "Transmission", value: (m) => m.specs.transmission, display: (m) => m.specs.transmission },
    ],
  },
  {
    title: "Rider aids",
    rows: [
      { label: "ABS", value: (m) => m.specs.abs, display: (m) => (m.specs.abs ? "Yes" : "No"), best: "high" },
      { label: "Cruise control", value: (m) => m.specs.cruiseControl, display: (m) => (m.specs.cruiseControl ? "Yes" : "No"), best: "high" },
      { label: "Rider modes", value: num("riderModes"), display: (m) => String(m.specs.riderModes), best: "high" },
    ],
  },
];

const toNum = (v: number | string | boolean) => (typeof v === "boolean" ? Number(v) : typeof v === "number" ? v : NaN);

export function CompareView({ models, offers }: { models: MotorcycleModel[]; offers: Record<string, ModelOffer> }) {
  const dispatch = useAppDispatch();
  const ids = useAppSelector(selectCompareIds);
  const [diffOnly, setDiffOnly] = useState(false);
  const [pick, setPick] = useState("");

  const selected = ids.map((id) => models.find((m) => m.id === id)).filter((m): m is MotorcycleModel => Boolean(m));
  const candidates = models.filter((m) => !ids.includes(m.id));

  if (selected.length === 0) {
    return (
      <div className="container-page py-14">
        <EmptyState
          icon={<GitCompareArrows className="h-10 w-10" strokeWidth={1.2} />}
          title="No bikes to compare yet"
          description="Tap Compare on any motorcycle or rental to add it here. You can compare up to three at a time."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink href="/motorcycles" variant="ink">Browse motorcycles</ButtonLink>
              <ButtonLink href="/rentals" variant="outline">Browse rentals</ButtonLink>
              <ButtonLink href="/motorcycles/finder" variant="outline">Bike finder</ButtonLink>
            </div>
          }
        />
        {candidates.length > 0 && (
          <div className="mx-auto mt-8 max-w-md">
            <AddPicker candidates={candidates} pick={pick} setPick={setPick} onAdd={(id) => { dispatch(toggleCompare(id)); setPick(""); }} />
          </div>
        )}
      </div>
    );
  }

  const cols = selected.length;
  const gridStyle = { gridTemplateColumns: `10rem repeat(${COMPARE_LIMIT}, minmax(13rem, 1fr))` };

  const bestIdx = (row: Row): Set<number> => {
    const out = new Set<number>();
    if (!row.best || cols < 2) return out;
    const vals = selected.map((m) => toNum(row.value(m)));
    if (vals.some(Number.isNaN)) return out;
    const target = row.best === "high" ? Math.max(...vals) : Math.min(...vals);
    if (vals.every((v) => v === target)) return out;
    vals.forEach((v, i) => v === target && out.add(i));
    return out;
  };
  const allSame = (row: Row) => new Set(selected.map((m) => String(row.value(m)))).size === 1;

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
          <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} className="h-4 w-4 accent-[var(--color-ink)]" />
          Show differences only
        </label>
        <Button variant="ghost" size="sm" onClick={() => dispatch(clearCompare())}>Clear all</Button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-md border border-line bg-white">
        <div className="min-w-[48rem]" role="table" aria-label="Motorcycle comparison">
          {/* header */}
          <div role="row" className="grid border-b border-line" style={gridStyle}>
            <div role="columnheader" className="p-4" />
            {selected.map((m) => {
              const o = offers[m.id];
              return (
                <div role="columnheader" key={m.id} className="border-l border-line p-4">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-bone">
                    <Media mediaKey={m.media} sizes="320px" />
                  </div>
                  <p className="eyebrow mt-3 text-muted">{m.year} · {m.make}</p>
                  <p className="text-lg font-bold leading-tight">{m.model}</p>
                  <p className="text-xs text-muted">{titleCase(m.category)}</p>
                  <dl className="mt-3 space-y-1 text-sm">
                    {o?.rentFrom !== undefined && (
                      <div className="flex justify-between gap-2"><dt className="text-muted">Rent from</dt><dd className="tabular font-semibold">{formatPrice(o.rentFrom)}/day</dd></div>
                    )}
                    {o?.buyFrom !== undefined && (
                      <div className="flex justify-between gap-2"><dt className="text-muted">Buy from</dt><dd className="tabular font-semibold">{formatPrice(o.buyFrom)}</dd></div>
                    )}
                    {!o && <p className="text-xs text-muted">Not currently listed</p>}
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold">
                    {o?.rentFrom !== undefined && <Link href={`/rentals/${m.slug}`} className="underline underline-offset-4 hover:text-brass-strong">Rent</Link>}
                    {o?.listingSlug && <Link href={`/motorcycles/${o.listingSlug}`} className="underline underline-offset-4 hover:text-brass-strong">Buy</Link>}
                    <button type="button" onClick={() => dispatch(toggleCompare(m.id))} className="ml-auto inline-flex items-center gap-1 text-muted hover:text-signal" aria-label={`Remove ${m.make} ${m.model}`}>
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>
              );
            })}
            {Array.from({ length: COMPARE_LIMIT - cols }).map((_, i) => (
              <div role="columnheader" key={`empty-${i}`} className="flex items-center justify-center border-l border-line bg-bone/50 p-4 text-xs text-muted">
                {i === 0 && candidates.length > 0 ? "Add a bike below" : "Empty slot"}
              </div>
            ))}
          </div>

          {groups.map((g) => {
            const rows = g.rows.filter((r) => !(diffOnly && cols > 1 && allSame(r)));
            if (rows.length === 0) return null;
            return (
              <div role="rowgroup" key={g.title}>
                <div role="row" className="bg-bone px-4 py-2"><span role="columnheader" className="eyebrow text-muted">{g.title}</span></div>
                {rows.map((r) => {
                  const best = bestIdx(r);
                  return (
                    <div role="row" key={r.label} className="grid border-t border-line text-sm" style={gridStyle}>
                      <div role="rowheader" className="p-4 text-muted">{r.label}</div>
                      {selected.map((m, i) => (
                        <div role="cell" key={m.id} className={cn("tabular border-l border-line p-4", best.has(i) && "bg-trail-soft font-bold text-trail")}>
                          {r.display(m)}
                          {best.has(i) && <span className="sr-only"> (best)</span>}
                        </div>
                      ))}
                      {Array.from({ length: COMPARE_LIMIT - cols }).map((_, i) => <div role="cell" key={i} className="border-l border-line" />)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">Highlighted values are the best in each row (more power or capacity; lower weight or seat height).</p>

      {cols < COMPARE_LIMIT && candidates.length > 0 && (
        <div className="mt-10 max-w-md">
          <AddPicker candidates={candidates} pick={pick} setPick={setPick} onAdd={(id) => { dispatch(toggleCompare(id)); setPick(""); }} />
        </div>
      )}
      <p className="sr-only" aria-live="polite">{formatNumber(cols)} bikes in comparison</p>
    </div>
  );
}

function AddPicker({ candidates, pick, setPick, onAdd }: { candidates: MotorcycleModel[]; pick: string; setPick: (v: string) => void; onAdd: (id: string) => void }) {
  return (
    <div>
      <label htmlFor="compare-add" className="eyebrow mb-2 block text-muted">Add a bike</label>
      <div className="flex gap-2">
        <select id="compare-add" value={pick} onChange={(e) => setPick(e.target.value)} className="h-11 min-w-0 flex-1 rounded-sm border border-line bg-white px-3 text-sm focus:border-ink">
          <option value="">Choose a model…</option>
          {candidates.map((m) => <option key={m.id} value={m.id}>{m.year} {m.make} {m.model}</option>)}
        </select>
        <Button variant="ink" disabled={!pick} onClick={() => pick && onAdd(pick)}><Plus className="h-4 w-4" aria-hidden="true" /> Add</Button>
      </div>
    </div>
  );
}
