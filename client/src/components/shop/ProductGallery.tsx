"use client";

import { useState } from "react";
import { Media } from "@/components/media/Media";
import { cn } from "@/lib/utils";

const views = [
  { label: "Main view", scale: "scale-100", origin: "origin-center" },
  { label: "Detail view", scale: "scale-[1.6]", origin: "origin-top-left" },
  { label: "Close-up", scale: "scale-[1.6]", origin: "origin-bottom-right" },
];

/** Product image gallery (Phase 1: one image with zoomed alternate views). */
export function ProductGallery({ mediaKey, name }: { mediaKey: string; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-md border border-line bg-white">
        <div className={cn("absolute inset-0 transition-transform duration-500 ease-out", views[active].scale, views[active].origin)}>
          <Media mediaKey={mediaKey} />
        </div>
        <span className="sr-only">{name} — {views[active].label}</span>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-3">
        {views.map((v, i) => (
          <li key={v.label}>
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-label={v.label}
              aria-pressed={active === i}
              className={cn("relative block aspect-square w-full overflow-hidden rounded-sm border bg-white", active === i ? "border-ink" : "border-line hover:border-steel")}
            >
              <div className={cn("absolute inset-0", v.scale, v.origin)}>
                <Media mediaKey={mediaKey} />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
