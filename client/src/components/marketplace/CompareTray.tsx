"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { Media } from "@/components/media/Media";
import { buttonClass } from "@/components/ui/Button";
import { clearCompare, selectCompareIds, toggleCompare } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export interface TrayModel {
  id: string;
  name: string;
  media: string;
}

/** Floating tray shown while at least one bike is in the compare list. */
export function CompareTray({ models }: { models: TrayModel[] }) {
  const dispatch = useAppDispatch();
  const ids = useAppSelector(selectCompareIds);
  const items = ids.map((id) => models.find((m) => m.id === id)).filter((m): m is TrayModel => Boolean(m));
  if (items.length === 0) return null;

  return (
    <div role="region" aria-label="Bike comparison" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-md border border-white/10 bg-asphalt/95 p-3 text-white shadow-2xl backdrop-blur sm:flex-nowrap sm:gap-4 sm:p-4">
        <ul className="flex items-center gap-2">
          {items.map((m) => (
            <li key={m.id} className="relative">
              <div className="relative h-12 w-16 overflow-hidden rounded-sm bg-bone">
                <Media mediaKey={m.media} sizes="64px" />
              </div>
              <button
                type="button"
                onClick={() => dispatch(toggleCompare(m.id))}
                aria-label={`Remove ${m.name} from comparison`}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-ink shadow hover:bg-brass"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
        <p className="min-w-0 flex-1 text-sm text-white/80" aria-live="polite">
          <span className="font-semibold text-white">{items.length}</span> of 3 bikes selected
        </p>
        <button type="button" onClick={() => dispatch(clearCompare())} className="text-xs font-semibold uppercase tracking-[0.08em] text-white/60 hover:text-white">
          Clear
        </button>
        <Link href="/compare" className={buttonClass({ variant: "brass", size: "sm" })}>
          Compare now
        </Link>
      </div>
    </div>
  );
}
