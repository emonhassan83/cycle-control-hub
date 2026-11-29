"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { isBooked, rangeHasBooked, toIso } from "./dates";
import { useToday } from "./useToday";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function MonthGrid({
  year,
  month,
  today,
  offerId,
  units,
  start,
  end,
  hover,
  onPick,
  onHover,
}: {
  year: number;
  month: number;
  today: string;
  offerId: string;
  units: number;
  start: string;
  end: string;
  hover: string;
  onPick: (iso: string) => void;
  onHover: (iso: string) => void;
}) {
  const first = new Date(year, month, 1);
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(first.getDay()).fill(null),
    ...Array.from({ length: count }, (_, i) => toIso(new Date(year, month, i + 1))),
  ];
  const previewEnd = start && !end && hover > start ? hover : "";
  const rangeEnd = end || previewEnd;

  return (
    <div>
      <p className="mb-3 text-center text-sm font-bold uppercase tracking-[0.1em]">
        {first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
      </p>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] font-semibold uppercase text-muted" aria-hidden="true">
        {WEEKDAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((iso, i) => {
          if (!iso) return <span key={`b${i}`} />;
          const past = iso < today;
          const booked = isBooked(offerId, iso, units);
          const disabled = past || booked;
          const isStart = iso === start;
          const isEnd = iso === end;
          const inRange = Boolean(start && rangeEnd && iso > start && iso < rangeEnd);
          const label = `${new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${booked ? ", booked" : past ? ", unavailable" : ""}`;
          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              aria-label={label}
              aria-pressed={isStart || isEnd}
              onClick={() => onPick(iso)}
              onMouseEnter={() => onHover(iso)}
              className={cn(
                "tabular relative mx-auto flex h-10 w-full max-w-11 items-center justify-center text-sm transition-colors",
                disabled && "cursor-not-allowed text-ink/30",
                booked && !past && "line-through decoration-signal/60",
                !disabled && !isStart && !isEnd && !inRange && "rounded-sm font-medium hover:bg-bone",
                inRange && "bg-brass-soft",
                (isStart || isEnd) && "rounded-sm bg-ink font-bold text-white",
                iso === today && !isStart && !isEnd && "ring-1 ring-inset ring-brass",
              )}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Controlled month-grid range picker. Booked (mock) and past days are disabled. */
export function AvailabilityCalendar({
  offerId,
  unitsAvailable,
  start,
  end,
  onChange,
}: {
  offerId: string;
  unitsAvailable: number;
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}) {
  const today = useToday();
  const [offset, setOffset] = useState(0);
  const [hover, setHover] = useState("");

  if (!today) return <div className="h-80 animate-pulse rounded-md bg-bone" aria-hidden="true" />;

  const base = new Date(`${today}T12:00:00`);
  const months = [0, 1].map((n) => {
    const d = new Date(base.getFullYear(), base.getMonth() + offset + n, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  function pick(iso: string) {
    if (!start || end) return onChange(iso, "");
    if (iso < start) return onChange(iso, "");
    if (rangeHasBooked(offerId, start, iso, unitsAvailable)) return onChange(iso, "");
    onChange(start, iso);
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOffset((o) => Math.max(0, o - 1))}
          disabled={offset === 0}
          aria-label="Previous month"
          className="flex h-9 w-9 items-center justify-center rounded-sm border border-line hover:bg-bone disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-xs text-muted" aria-live="polite">
          {!start ? "Select a pickup day" : !end ? "Now select your return day" : "Range selected"}
        </p>
        <button
          type="button"
          onClick={() => setOffset((o) => Math.min(11, o + 1))}
          aria-label="Next month"
          className="flex h-9 w-9 items-center justify-center rounded-sm border border-line hover:bg-bone"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2" onMouseLeave={() => setHover("")}>
        {months.map((m, i) => (
          <div key={`${m.year}-${m.month}`} className={i === 1 ? "hidden md:block" : undefined}>
            <MonthGrid {...m} today={today} offerId={offerId} units={unitsAvailable} start={start} end={end} hover={hover} onPick={pick} onHover={setHover} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-ink" /> Selected</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-brass-soft" /> In range</span>
        <span className="inline-flex items-center gap-1.5"><span className="text-ink/30 line-through decoration-signal/60">12</span> Booked / past</span>
      </div>
      {start && (
        <button type="button" onClick={() => onChange("", "")} className="mt-3 text-xs font-semibold underline underline-offset-2 hover:text-brass-strong">
          Clear dates
        </button>
      )}
    </div>
  );
}
