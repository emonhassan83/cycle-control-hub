"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { App } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { setUnitStatus } from "@/lib/actions/staff";

export interface FleetUnit {
  id: string;
  bike: string;
  plate: string;
  mileage: number;
  status: string;
}

const columns = ["available", "rented", "reserved", "maintenance"] as const;

export function FleetBoard({ units }: { units: FleetUnit[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const change = async (u: FleetUnit, status: "available" | "maintenance") => {
    setBusy(u.id);
    const res = await setUnitStatus(u.id, status);
    setBusy(null);
    if (!res.ok) return message.error(res.error);
    message.success(`${u.bike} ${u.plate} marked ${status}`);
    router.refresh();
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {columns.map((status) => {
        const list = units.filter((u) => u.status === status);
        return (
          <div key={status} className="rounded-md border border-line bg-white">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <StatusTag status={status} />
              <span className="tabular text-sm font-bold">{list.length}</span>
            </div>
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {list.length === 0 && <li className="px-4 py-3 text-xs text-muted">None</li>}
              {list.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{u.bike}</span>
                    <span className="block text-xs text-muted">{u.plate} · {u.mileage.toLocaleString()} mi</span>
                  </span>
                  {(status === "available" || status === "maintenance") && (
                    <button
                      type="button"
                      disabled={busy === u.id}
                      onClick={() => change(u, status === "available" ? "maintenance" : "available")}
                      className="shrink-0 rounded-sm border border-line px-2 py-1 text-xs font-semibold hover:bg-bone disabled:opacity-50"
                    >
                      {status === "available" ? "To maintenance" : "Make available"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
