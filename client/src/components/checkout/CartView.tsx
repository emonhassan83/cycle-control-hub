"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import { Media } from "@/components/media/Media";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { formatPrice } from "@/lib/utils";
import { removeLine, selectCartLines, selectHydrated, setQuantity } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { FREE_SHIPPING_AT } from "./pricing";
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
  const ready = useAppSelector(selectHydrated);
  const all = useAppSelector(selectCartLines);
  const lines = all.filter((l) => l.kind === "product");
  const dispatch = useAppDispatch();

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

  const subtotal = lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const toFreeShipping = Math.max(0, FREE_SHIPPING_AT - subtotal);
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_AT) * 100);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
      <section aria-label="Cart items">
        {(
          <div className="mb-5 rounded-md border border-line bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Truck className="h-4 w-4 text-brass-strong" aria-hidden="true" />
              {toFreeShipping > 0 ? (
                <>Add {formatPrice(toFreeShipping, { cents: true })} more for free shipping</>
              ) : (
                <>You&apos;ve unlocked free shipping</>
              )}
            </p>
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={FREE_SHIPPING_AT}
              aria-valuenow={Math.min(FREE_SHIPPING_AT, Math.round(subtotal))}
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
        <div className="mt-6">
          <TotalsRows subtotal={subtotal} />
        </div>
        <p className="mt-3 text-xs text-muted">
          Shipping is {formatPrice(9.99, { cents: true })}, free on orders over {formatPrice(FREE_SHIPPING_AT)}. Pickup is free. Coupons and tax are applied at checkout.
        </p>
        <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
          Checkout <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </aside>
    </div>
  );
}
