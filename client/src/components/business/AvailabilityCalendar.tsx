"use client";

import { Select } from "antd";
import { useState } from "react";
import type { Option } from "./kit";
import { cn } from "@/lib/utils";

export interface CalUnit {
  id: string;
  label: string;
  plate: string;
  branchId: string;
  status: string;
}
export interface CalBooking {
  unitId: string;
  start: string;
  end: string;
  reference: string;
  customerName: string;
}

type Cell = { kind: "free" } | { kind: "booked"; title: string } | { kind: "maintenance" };

const cellStyle: Record<Cell["kind"], string> = {
  free: "bg-trail-soft/60",
  booked: "bg-ink text-white cursor-not-allowed",
  maintenance: "bg-caution-soft text-[#8a520f] cursor-not-allowed",
};

export function AvailabilityCalendar({
  days,
  units,
  bookings,
  branches,
}: {
  days: string[];
  units: CalUnit[];
  bookings: CalBooking[];
  branches: Option[];
}) {
  const [branch, setBranch] = useState<string>();

  const visible = units.filter((u) => !branch || u.branchId === branch);

  const cellFor = (u: CalUnit, day: string): Cell => {
    const b = bookings.find((x) => x.unitId === u.id && x.start <= day && x.end >= day);
    if (b) return { kind: "booked", title: `${b.reference} · ${b.customerName}` };
    if (u.status === "maintenance") return { kind: "maintenance" };
    return { kind: "free" };
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Select allowClear placeholder="All branches" className="w-full sm:w-56" options={branches} value={branch} onChange={setBranch} />
        <ul className="flex flex-wrap gap-4 text-xs" aria-label="Legend">
          {[
            ["bg-ink", "Booked"],
            ["bg-caution-soft border border-caution", "Maintenance"],
            ["bg-trail-soft", "Available"],
          ].map(([c, l]) => (
            <li key={l} className="flex items-center gap-1.5"><span className={cn("inline-block h-3 w-3 rounded-sm", c)} />{l}</li>
          ))}
        </ul>
      </div>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="border-collapse text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-44 border-b border-r border-line bg-bone px-3 py-2 text-left">Unit</th>
              {days.map((d) => (
                <th key={d} className="min-w-10 border-b border-line bg-bone px-1 py-2 text-center font-semibold">
                  <div>{new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "narrow" })}</div>
                  <div className="tabular">{d.slice(8)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={days.length + 1} className="px-3 py-6 text-center text-muted">No units in this branch.</td></tr>
            )}
            {visible.map((u) => (
              <tr key={u.id}>
                <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-white px-3 py-1.5 text-left font-medium">
                  <div className="whitespace-nowrap">{u.label}</div>
                  <div className="text-[11px] font-normal text-muted">{u.plate}</div>
                </th>
                {days.map((d) => {
                  const c = cellFor(u, d);
                  return (
                    <td key={d} className="border-b border-line p-0.5">
                      <div title={c.kind === "booked" ? c.title : c.kind === "free" ? "Available" : "In maintenance"} aria-label={`${u.label} ${d} ${c.kind}`} className={cn("h-7 w-full min-w-9 rounded-sm", cellStyle[c.kind])} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">Showing confirmed, pending-payment and checked-out bookings. Placing manual holds is not available yet.</p>
    </div>
  );
}
