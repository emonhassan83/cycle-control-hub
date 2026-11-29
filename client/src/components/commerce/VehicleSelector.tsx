"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { Bike } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { cn, vehicleHref, vehicleLabel } from "@/lib/utils";
import { selectVehicle, selectVehicleSel } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { Make } from "@/types";

/**
 * Make → Model → Year selector ("Shop by your bike"). Saves the selection to the
 * store (persisted) and routes to the fitment landing page.
 */
export function VehicleSelector({
  makes,
  tone = "light",
  layout = "row",
  submitLabel = "Shop parts",
  navigate = true,
  className,
}: {
  makes: Make[];
  tone?: "light" | "dark";
  layout?: "row" | "stack";
  submitLabel?: string;
  /** When false, only updates the selected vehicle (used inside shop pages). */
  navigate?: boolean;
  className?: string;
}) {
  const uid = useId();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const selected = useAppSelector(selectVehicleSel);
  const [make, setMake] = useState(selected?.make ?? "");
  const [model, setModel] = useState(selected?.model ?? "");
  const [year, setYear] = useState(selected ? String(selected.year) : "");

  // Sync with the stored vehicle when it changes elsewhere (e.g. after rehydration).
  const [synced, setSynced] = useState(selected);
  if (selected !== synced) {
    setSynced(selected);
    if (selected) {
      setMake(selected.make);
      setModel(selected.model);
      setYear(String(selected.year));
    }
  }

  const models = useMemo(() => makes.find((m) => m.name === make)?.models ?? [], [makes, make]);
  const years = useMemo(() => models.find((m) => m.name === model)?.years ?? [], [models, model]);

  const field = cn("h-12 w-full", tone === "dark" ? "field-dark" : "field-light");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!make || !model || !year) return;
    const v = { make, model, year: Number(year) };
    dispatch(selectVehicle(v));
    if (navigate) router.push(vehicleHref(v));
  };

  return (
    <form onSubmit={submit} className={cn("w-full", className)} aria-label="Select your motorcycle">
      <div className={cn("grid gap-2", layout === "row" ? "sm:grid-cols-[1fr_1fr_0.7fr_auto]" : "grid-cols-1")}>
        <label className="sr-only" htmlFor={`${uid}-make`}>Make</label>
        <select
          id={`${uid}-make`}
          className={field}
          value={make}
          onChange={(e) => {
            setMake(e.target.value);
            setModel("");
            setYear("");
          }}
        >
          <option value="">Make</option>
          {makes.map((m) => (
            <option key={m.slug} value={m.name}>{m.name}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`${uid}-model`}>Model</label>
        <select
          id={`${uid}-model`}
          className={field}
          value={model}
          disabled={!make}
          onChange={(e) => {
            setModel(e.target.value);
            setYear("");
          }}
        >
          <option value="">Model</option>
          {models.map((m) => (
            <option key={m.name} value={m.name}>{m.name}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`${uid}-year`}>Year</label>
        <select id={`${uid}-year`} className={field} value={year} disabled={!model} onChange={(e) => setYear(e.target.value)}>
          <option value="">Year</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <button type="submit" disabled={!make || !model || !year} className={buttonClass({ variant: "brass", size: "md", className: "h-12" })}>
          <Bike className="h-4 w-4" aria-hidden="true" /> {submitLabel}
        </button>
      </div>
      {selected && (
        <p className={cn("mt-3 text-xs", tone === "dark" ? "text-white/60" : "text-muted")}>
          Current bike: <span className="font-semibold">{vehicleLabel(selected)}</span>{" "}
          <button type="button" className="underline underline-offset-2 hover:text-brass" onClick={() => dispatch(selectVehicle(null))}>
            Clear
          </button>
        </p>
      )}
    </form>
  );
}
