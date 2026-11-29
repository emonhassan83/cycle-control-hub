"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { subscribe } from "@/lib/actions/account";
import { Badge } from "@/components/ui/primitives";
import { cn, formatPrice } from "@/lib/utils";
import type { Plan } from "@/types";

type Billing = "monthly" | "yearly";

export function PlanCards({
  plans,
  ctaHref,
  ctaLabel = "Get started",
  note,
  checkout,
  currentCode,
}: {
  plans: Plan[];
  ctaHref: string;
  ctaLabel?: string;
  note?: string;
  /** Signed-in customers subscribe in place; others are sent to ctaHref. */
  checkout?: boolean;
  currentCode?: string;
}) {
  const [billing, setBilling] = useState<Billing>("monthly");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const choose = (code: string) =>
    start(async () => {
      setError("");
      const r = await subscribe(code, billing === "monthly" ? "month" : "year");
      if (!r.ok) setError(r.error);
      else setDone(code);
    });
  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-sm border border-line bg-white p-1">
          {(["monthly", "yearly"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={billing === b}
              onClick={() => setBilling(b)}
              className={cn(
                "rounded-sm px-5 py-2 text-xs font-bold uppercase tracking-[0.1em] transition-colors",
                billing === b ? "bg-brass text-ink" : "text-muted hover:text-ink",
              )}
            >
              {b}
              {b === "yearly" && <span className="ml-1.5 normal-case tracking-normal">save ~2 mo</span>}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {plans.map((p) => {
          const free = p.priceMonthly === 0;
          const price = billing === "monthly" ? p.priceMonthly : p.priceYearly;
          const saving = Math.round((p.priceMonthly * 12 - p.priceYearly) * 100) / 100;
          return (
            <li
              key={p.id}
              className={cn(
                "relative flex flex-col rounded-md border p-7",
                p.highlighted ? "border-brass bg-asphalt text-white shadow-[0_24px_50px_-24px_rgba(0,0,0,0.6)] lg:-my-3" : "border-line bg-white",
              )}
            >
              {p.highlighted && <Badge className="absolute right-5 top-5 !bg-brass !text-ink">Most popular</Badge>}
              <h3 className="display text-4xl">{p.name}</h3>
              <p className={cn("mt-1 text-sm", p.highlighted ? "text-white/70" : "text-muted")}>{p.tagline}</p>
              <p className="tabular mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-bold">{free ? "Free" : formatPrice(price)}</span>
                {!free && <span className={cn("text-sm", p.highlighted ? "text-white/60" : "text-muted")}>/{billing === "monthly" ? "mo" : "yr"}</span>}
              </p>
              <p className={cn("mt-1 h-5 text-xs font-semibold", p.highlighted ? "text-brass" : "text-trail")}>
                {!free && billing === "yearly" ? `You save ${formatPrice(saving)} a year` : ""}
              </p>
              <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brass" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              {p.id === currentCode || p.id === done ? (
                <span className={buttonClass({ variant: "outline", size: "lg", className: "mt-8 w-full pointer-events-none opacity-70" })}>Your plan</span>
              ) : checkout && !free ? (
                <Button variant={p.highlighted ? "brass" : "outline"} size="lg" className="mt-8 w-full" disabled={pending} onClick={() => choose(p.id)}>
                  {pending ? "Working…" : ctaLabel}
                </Button>
              ) : (
                <Link
                  href={ctaHref.startsWith("/") ? `${ctaHref}?plan=${p.id}` : ctaHref}
                  className={buttonClass({ variant: p.highlighted ? "brass" : "outline", size: "lg", className: "mt-8 w-full" })}
                >
                  {free ? "Join free" : ctaLabel}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-4 text-center text-sm font-medium text-signal">{error}</p>}
      {done && <p role="status" className="mt-4 text-center text-sm font-medium text-trail">Membership active. See it in your <Link href="/account/membership" className="underline">account</Link>.</p>}
      {note && <p className="mt-6 text-center text-xs text-muted">{note}</p>}
    </div>
  );
}
