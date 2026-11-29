"use client";

import Link from "next/link";
import { Tabs } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { Media } from "@/components/media/Media";
import { formatDate, formatPrice } from "@/lib/utils";

export interface RentalItem {
  reference: string;
  bike: string;
  media: string;
  branch: string;
  start: string;
  end: string;
  status: string;
  total: number;
}

function List({ items, empty }: { items: RentalItem[]; empty: string }) {
  if (items.length === 0) return <p className="rounded-md border border-dashed border-line p-10 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.reference}>
          <Link href={`/account/rentals/${r.reference}`} className="flex gap-4 rounded-md border border-line bg-white p-3 hover:shadow-md">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-sm sm:h-24 sm:w-36">
              <Media mediaKey={r.media} sizes="144px" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold">{r.bike} <StatusTag status={r.status} /></p>
              <p className="text-xs text-muted">{r.branch}</p>
              <p className="mt-1 text-xs">{formatDate(r.start)} to {formatDate(r.end)}</p>
              <p className="mt-1 text-xs text-muted">{r.reference} · {formatPrice(r.total)}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RentalTabs({ upcoming, past }: { upcoming: RentalItem[]; past: RentalItem[] }) {
  return (
    <Tabs
      size="large"
      items={[
        { key: "upcoming", label: `Upcoming (${upcoming.length})`, children: <List items={upcoming} empty="No upcoming rentals." /> },
        { key: "past", label: `Past (${past.length})`, children: <List items={past} empty="No past rentals yet." /> },
      ]}
    />
  );
}
