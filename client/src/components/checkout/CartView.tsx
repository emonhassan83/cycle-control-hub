"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, Truck } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { formatPrice } from "@/lib/utils";
import { removeLine, selectCartLines, setQuantity } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PROMO_CODE, FREE_SHIPPING_AT, computeTotals } from "./pricing";
import { setPromoApplied, useCartReady, usePromoApplied } from "./store";
import { TotalsRows } from "./TotalsRows";

function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]" aria-busy="true" aria-label="Loading your cart">
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-md bg-bone" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-md bg-bone" />
    </div>
  );
}

export function CartView() {
  const ready = useCartReady();
  const lines = useAppSelector(selectCartLines);
  const dispatch = useAppDispatch();
  const promo = usePromoApplied();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  if (!ready) return <CartSkeleton />;

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-10 w-10" />}
        title="Your cart is empty"
        description="Browse parts and gear that fit your bike, or book your next ride."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/parts">Shop parts</ButtonLink>
            <ButtonLink href="/rentals" variant="outline">Browse rentals</ButtonLink>
          </div>
        }
      />
    );
  }

  const t = computeTotals(lines, { promo });
  const progress = Math.min(100, (t.productSubtotal / FREE_SHIPPING_AT) * 100);

  const applyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().toUpperCase() === PROMO_CODE) {
      setPromoApplied(true);
      setError("");
      setCode("");
    } else {
      setError("That code isn't valid. Check the spelling and try again.");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
      <section aria-label="Cart items">
        {t.hasProducts && (
          <div className="mb-5 rounded-md border border-line bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Truck className="h-4 w-4 text-brass-strong" aria-hidden="true" />
              {t.toFreeShipping > 0 ? (
                <>Add {formatPrice(t.toFreeShipping, { cents: true })} more for free shipping</>
              ) : (
                <>You&apos;ve unlocked free shipping</>
              )}
            </p>
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={FREE_SHIPPING_AT}
              aria-valuenow={Math.min(FREE_SHIPPING_AT, Math.round(t.productSubtotal))}
              aria-label="Progress to free shipping"
            >
              <div className="h-full rounded-full bg-brass transition-[width] duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
        <ul className="divide-y divide-line rounded-md border border-line bg-white">
          {lines.map((l) => (
            <li key={l.id} className="flex gap-4 p-4 sm:p-5">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-bone sm:h-24 sm:w-24">
                <Media mediaKey={l.media} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{l.title}</p>
                  {l.subtitle && <p className="mt-0.5 text-sm text-muted">{l.subtitle}</p>}
                  <p className="tabular mt-1 text-sm text-muted">{formatPrice(l.unitPrice, { cents: true })}{l.kind === "product" ? " each" : ""}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  {l.kind === "product" ? (
                    <div className="inline-flex items-center rounded-sm border border-line" role="group" aria-label={`Quantity for ${l.title}`}>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={l.quantity <= 1}
                        onClick={() => dispatch(setQuantity({ id: l.id, quantity: l.quantity - 1 }))}
                        className="flex h-9 w-9 items-center justify-center hover:bg-bone disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular w-8 text-center text-sm font-semibold" aria-live="polite">{l.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={l.quantity >= 99}
                        onClick={() => dispatch(setQuantity({ id: l.id, quantity: l.quantity + 1 }))}
                        className="flex h-9 w-9 items-center justify-center hover:bg-bone disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                      {l.kind === "rental" ? "Deposit" : l.kind === "service" ? "Service" : "Bike"}
                    </span>
                  )}
                  <div className="flex items-center gap-3">
                    <p className="tabular font-bold">{formatPrice(l.unitPrice * l.quantity, { cents: true })}</p>
                    <button
                      type="button"
                      onClick={() => dispatch(removeLine(l.id))}
                      aria-label={`Remove ${l.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-sm text-muted hover:bg-signal-soft hover:text-signal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/parts" className="font-semibold text-brass-strong hover:underline">Continue shopping parts</Link>
          <Link href="/rentals" className="font-semibold text-brass-strong hover:underline">Browse rentals</Link>
        </div>
      </section>

      <aside aria-label="Order summary" className="rounded-md border border-line bg-white p-6 lg:sticky lg:top-28">
        <h2 className="display text-3xl">Order summary</h2>
        <div className="mt-5">
          {promo ? (
            <div className="flex items-center justify-between rounded-sm bg-trail-soft px-3 py-2 text-sm text-trail">
              <span className="flex items-center gap-2 font-semibold"><Tag className="h-4 w-4" aria-hidden="true" /> RIDE10 applied</span>
              <button type="button" className="text-xs underline" onClick={() => setPromoApplied(false)}>Remove</button>
            </div>
          ) : (
            <form onSubmit={applyPromo} noValidate>
              <label htmlFor="promo" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em]">Promo code</label>
              <div className="flex gap-2">
                <input
                  id="promo"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setError("");
                  }}
                  autoComplete="off"
                  aria-invalid={!!error}
                  aria-describedby={error ? "promo-err" : undefined}
                  className="field-light h-11 min-w-0 flex-1 uppercase"
                  placeholder="RIDE10"
                />
                <Button type="submit" variant="outline" size="md">Apply</Button>
              </div>
              {error && <p id="promo-err" role="alert" className="mt-1.5 text-xs font-medium text-signal">{error}</p>}
            </form>
          )}
        </div>
        <div className="mt-6">
          <TotalsRows t={t} />
        </div>
        <p className="mt-3 text-xs text-muted">
          Shipping is {formatPrice(12.5, { cents: true })}, free on parts and gear over {formatPrice(FREE_SHIPPING_AT)}. Pickup is free.
          Rental deposits are a hold, not a charge.
        </p>
        <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
          Checkout <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </aside>
    </div>
  );
}
