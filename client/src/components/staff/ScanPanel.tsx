"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Input } from "antd";
import { Camera, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Simulates a QR scan: staff type or paste the booking reference from the customer's pickup pass. */
export function ScanPanel({ knownRefs }: { knownRefs: string[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const go = () => {
    const ref = value.trim().toUpperCase();
    if (!ref) return setError("Enter a booking reference.");
    if (!knownRefs.includes(ref)) return setError(`No booking ${ref} at this branch.`);
    router.push(`/staff/handover/${ref}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex aspect-video max-h-56 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line bg-bone text-muted">
        <Camera className="h-8 w-8" aria-hidden="true" />
        <p className="px-4 text-center text-xs">Camera scanning arrives with the mobile app. Use the reference below to simulate a scan.</p>
      </div>
      <div>
        <label htmlFor="scan-ref" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Booking reference</label>
        <Input
          id="scan-ref"
          size="large"
          className="h-12"
          placeholder="CH-R-1002"
          value={value}
          status={error ? "error" : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          onPressEnter={go}
        />
        {error && <p role="alert" className="mt-1 text-xs text-signal">{error}</p>}
      </div>
      <Button variant="brass" size="lg" className="w-full" onClick={go}>
        <ScanLine className="h-4 w-4" aria-hidden="true" /> Simulate scan
      </Button>
    </div>
  );
}
