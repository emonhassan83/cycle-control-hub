"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  className,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  className?: string;
}) {
  const btn = "flex h-full w-11 items-center justify-center transition-colors hover:bg-bone disabled:opacity-40";
  return (
    <div role="group" aria-label="Quantity" className={cn("inline-flex h-14 items-stretch rounded-sm border border-line bg-white", className)}>
      <button type="button" className={btn} aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus className="h-4 w-4" />
      </button>
      <output aria-live="polite" className="tabular flex w-10 items-center justify-center text-sm font-bold">{value}</output>
      <button type="button" className={btn} aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
