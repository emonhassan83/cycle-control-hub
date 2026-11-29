"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { cancelServiceBooking, payServiceBooking } from "@/lib/actions/account";

export function ServiceJobActions({ id, canCancel, canPay }: { id: string; canCancel: boolean; canPay: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string } | undefined>) =>
    start(async () => {
      const r = await fn();
      if (r && !r.ok) setError(r.error ?? "Something went wrong.");
    });
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        {canPay && <Button size="sm" variant="brass" disabled={pending} onClick={() => run(() => payServiceBooking(id))}>Pay</Button>}
        {canCancel && <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => cancelServiceBooking(id))}>Cancel</Button>}
      </div>
      {error && <p role="alert" className="text-xs text-signal">{error}</p>}
    </div>
  );
}
