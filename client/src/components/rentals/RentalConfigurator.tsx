"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { Rating } from "@/components/ui/primitives";
import { quoteRental } from "@/lib/actions/storefront";
import { cn, formatPrice } from "@/lib/utils";
import type { InsuranceOption, InsuranceTier, RentalAddOn, RentalOffer } from "@/types";
import { AvailabilityCalendar } from "./AvailabilityCalendar";
import { fmtDay, rentalDays } from "./dates";
import { PriceBreakdown } from "./PriceBreakdown";
import type { Quote } from "./pricing";

/** Availability calendar + protection + add-ons + live price, with a sticky mobile price bar. */
export function RentalConfigurator({
  offer,
  title,
  insuranceOptions,
  addOns,
  rating,
}: {
  offer: RentalOffer;
  title: string;
  insuranceOptions: InsuranceOption[];
  addOns: RentalAddOn[];
  /** Average + count from the reviews summary; hidden when there are no reviews. */
  rating?: { average: number; count: number };
}) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [insurance, setInsurance] = useState<InsuranceTier>(insuranceOptions[0]?.tier ?? "basic");
  const [picked, setPicked] = useState<string[]>([]);

  const ready = Boolean(start && end && end > start);
  const days = ready ? rentalDays(start, end) : 0;
  const [quoted, setQuoted] = useState<{ key: string; quote?: Quote; error?: string }>({ key: "" });
  const qKey = ready ? `${offer.id}|${start}|${end}|${insurance}|${picked.join(",")}` : "";
  const quote = quoted.key === qKey ? quoted.quote : undefined;
  const quoteError = quoted.key === qKey ? quoted.error : undefined;

  useEffect(() => {
    if (!qKey) return;
    let live = true;
    quoteRental({ rateId: offer.id, start, end, insurance, addOnCodes: picked }).then((r) => {
      if (live) setQuoted({ key: qKey, quote: r.ok ? r.data : undefined, error: r.ok ? undefined : r.error });
    });
    return () => {
      live = false;
    };
  }, [qKey, offer.id, start, end, insurance, picked]);

  const href = `/rentals/book?${new URLSearchParams({
    offer: offer.id,
    ...(ready ? { start, end } : {}),
    insurance,
    ...(picked.length ? { addons: picked.join(",") } : {}),
  }).toString()}`;

  const cta = (
    <Link
      href={href}
      aria-disabled={!ready}
      tabIndex={ready ? undefined : -1}
      onClick={(e) => { if (!ready) e.preventDefault(); }}
      className={buttonClass({ size: "lg", className: cn("w-full", !ready && "pointer-events-none opacity-50") })}
    >
      Continue to booking <ArrowRight className="h-4 w-4" />
    </Link>
  );

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-12">
        <section aria-labelledby="cfg-dates">
          <h3 id="cfg-dates" className="display text-3xl">1. Choose your dates</h3>
          <p className="mt-2 text-sm text-muted">Pickup and return on any open day. Round-trip rentals only; {offer.mileageLimitPerDay} mi / day included.</p>
          <div className="mt-6 rounded-md border border-line bg-white p-4 sm:p-6">
            <AvailabilityCalendar offerId={offer.id} start={start} end={end} onChange={(s, e) => { setStart(s); setEnd(e); }} />
          </div>
        </section>

        <section aria-labelledby="cfg-ins">
          <h3 id="cfg-ins" className="display text-3xl">2. Protection</h3>
          <div role="radiogroup" aria-labelledby="cfg-ins" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {insuranceOptions.map((o) => {
              const active = insurance === o.tier;
              return (
                <button
                  key={o.tier}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setInsurance(o.tier)}
                  className={cn("flex flex-col rounded-md border p-5 text-left transition-colors", active ? "border-ink bg-white ring-1 ring-ink" : "border-line bg-white hover:border-ink/50")}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-bold">{o.name}</span>
                    <span className="tabular text-sm font-semibold">{formatPrice(o.pricePerDay)}/day</span>
                  </span>
                  <span className="mt-1 text-xs text-muted">{formatPrice(o.deductible)} deductible</span>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {o.coverage.map((c) => (
                      <li key={c} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" />{c}</li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="cfg-add">
          <h3 id="cfg-add" className="display text-3xl">3. Add-ons</h3>
          <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {addOns.map((a) => {
              const on = picked.includes(a.id);
              return (
                <li key={a.id}>
                  <label className={cn("flex h-full cursor-pointer gap-3 rounded-md border bg-white p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brass", on ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/50")}>
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-[#16181c]"
                      checked={on}
                      onChange={() => setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id]))}
                    />
                    <span className="flex-1">
                      <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                        {a.name}<span className="tabular">{formatPrice(a.pricePerDay)}/day</span>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">{a.description}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Price summary">
        <div className="rounded-md border border-line bg-white p-6">
          <p className="eyebrow text-muted">{title}</p>
          <div className="mt-2 flex items-end justify-between">
            <span className="tabular text-3xl font-bold">{formatPrice(offer.dailyRate)}<span className="ml-1 text-xs font-medium text-muted">/ day</span></span>
            {rating && rating.count > 0 && <Rating value={rating.average} count={rating.count} className="text-xs" />}
          </div>
          <p className="mt-1 text-xs text-muted">or {formatPrice(offer.weeklyRate)} / week · {offer.mileageLimitPerDay} mi/day · ${offer.overagePerMile.toFixed(2)}/mi over</p>
          <div className="mt-5 border-t border-line pt-5">
            {ready ? (
              <>
                <p className="mb-3 text-sm font-semibold">{fmtDay(start, { weekday: "short", month: "short", day: "numeric" })} → {fmtDay(end, { weekday: "short", month: "short", day: "numeric" })}</p>
                {quote ? <PriceBreakdown quote={quote} /> : quoteError ? <p role="alert" className="text-sm text-signal">{quoteError}</p> : <p className="text-sm text-muted">Calculating price…</p>}
              </>
            ) : (
              <p className="text-sm text-muted">Pick pickup and return dates to see your total.</p>
            )}
          </div>
          <div className="mt-5 hidden lg:block">{cta}</div>
          {!ready && <p className="mt-3 hidden text-center text-xs text-muted lg:block">Select dates to continue</p>}
        </div>
      </aside>

      {/* Mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(22,24,28,0.3)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="tabular text-lg font-bold leading-tight">{ready ? (quote ? formatPrice(quote.total) : "…") : `${formatPrice(offer.dailyRate)}/day`}</p>
            <p className="truncate text-xs text-muted">{ready ? `${days} ${days === 1 ? "day" : "days"} · deposit held ${formatPrice(offer.deposit)}` : "Select dates above"}</p>
          </div>
          <div className="w-44 shrink-0">
            <Link
              href={href}
              aria-disabled={!ready}
              tabIndex={ready ? undefined : -1}
              onClick={(e) => { if (!ready) e.preventDefault(); }}
              className={buttonClass({ className: cn("w-full", !ready && "pointer-events-none opacity-50") })}
            >
              Book
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
