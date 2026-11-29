import { cn } from "@/lib/utils";

/** Infinite promo ticker. Pure CSS; pauses on hover and stops for reduced motion. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = [...items, ...items];
  return (
    <div className={cn("group relative overflow-hidden bg-brass py-3 text-ink", className)} aria-label="Current offers">
      <ul className="flex w-max animate-marquee gap-12 group-hover:[animation-play-state:paused]">
        {row.map((item, i) => (
          <li key={i} aria-hidden={i >= items.length} className="flex shrink-0 items-center gap-12 text-xs font-bold uppercase tracking-[0.18em]">
            {item}
            <span className="h-1.5 w-1.5 rotate-45 bg-ink" aria-hidden="true" />
          </li>
        ))}
      </ul>
    </div>
  );
}
