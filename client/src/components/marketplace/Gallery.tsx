"use client";

import { useState } from "react";
import { Media } from "@/components/media/Media";
import { cn } from "@/lib/utils";

export interface GalleryItem {
  mediaKey: string;
  label: string;
  tone: "light" | "dark";
  filter?: string;
}

export function Gallery({ items }: { items: GalleryItem[] }) {
  const [active, setActive] = useState(0);
  const current = items[active] ?? items[0];
  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-bone">
        <Media key={active} mediaKey={current.mediaKey} tone={current.tone} priority sizes="(min-width: 1024px) 60vw, 100vw" className={current.filter} />
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-3" aria-label="Gallery thumbnails">
        {items.map((it, i) => (
          <li key={it.label}>
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${it.label}`}
              aria-current={i === active}
              className={cn("relative block aspect-[4/3] w-full overflow-hidden rounded-sm border-2 transition-colors", i === active ? "border-ink" : "border-transparent hover:border-line")}
            >
              <Media mediaKey={it.mediaKey} tone={it.tone} sizes="160px" className={it.filter} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
