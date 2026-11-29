"use client";

import { useState, useTransition } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { simulatePayment } from "@/lib/actions/checkout";

export function PayPanel({ paymentId, purpose, amount }: { paymentId: string; purpose: string; amount: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const go = (outcome: "succeeded" | "expired") =>
    start(async () => {
      const r = await simulatePayment(paymentId, outcome, purpose);
      if (r && !r.ok) setError(r.error);
    });
  return (
    <div className="rounded-md border border-line bg-white p-8">
      <div className="flex items-start gap-3 rounded-md border border-caution/40 bg-caution-soft/60 p-4 text-sm">
        <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-caution" aria-hidden="true" />
        <p>
          <strong>Test mode — no real card is charged.</strong> This stands in for the payment provider. Choose an outcome to continue.
        </p>
      </div>
      <p className="mt-6 text-sm text-muted">Amount due</p>
      <p className="tabular text-4xl font-bold">{amount}</p>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-signal">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" disabled={pending} onClick={() => go("succeeded")}>
          {pending ? "Processing…" : `Pay ${amount}`}
        </Button>
        <Button size="lg" variant="outline" disabled={pending} onClick={() => go("expired")}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
