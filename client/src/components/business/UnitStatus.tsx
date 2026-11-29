"use client";

import { Select } from "antd";
import { setUnitStatusAction } from "@/lib/actions/business";
import { useExec } from "./kit";

const OPTIONS = [
  { value: "available", label: "Available" },
  { value: "maintenance", label: "In maintenance" },
  { value: "retired", label: "Retired" },
];

/** Owner-controlled unit states. Rented, reserved, for-sale and sold are set by bookings and listings. */
export function UnitStatus({ id, status }: { id: string; status: string }) {
  const { busy, exec } = useExec();
  const locked = !OPTIONS.some((o) => o.value === status);
  return (
    <Select<"available" | "maintenance" | "retired">
      aria-label="Set unit status"
      size="small"
      className="w-40"
      loading={busy}
      disabled={busy || locked}
      value={locked ? undefined : (status as "available" | "maintenance" | "retired")}
      placeholder={locked ? "Managed automatically" : undefined}
      options={OPTIONS}
      onChange={(v: "available" | "maintenance" | "retired") => exec(() => setUnitStatusAction(id, v), "Unit status updated.")}
    />
  );
}
