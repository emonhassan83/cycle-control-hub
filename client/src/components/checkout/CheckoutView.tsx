"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Lock, MapPin, Package, Tag } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { placeOrder, previewCoupon, syncCart } from "@/lib/actions/checkout";
import { cn, formatPrice } from "@/lib/utils";
import { selectCartLines, selectHydrated } from "@/store";
import { useAppSelector } from "@/store/hooks";
import { CheckboxField, TextField } from "./Fields";
import { TotalsRows } from "./TotalsRows";

interface ServerLine {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  available: number;
  stock: string;
  media?: string;
}
interface ServerCart {
  lines: ServerLine[];
  subtotal: number;
}

type Addr = { line1: string; city: string; state: string; postalCode: string };

export function CheckoutView({ defaultAddress }: { defaultAddress?: Partial<Addr> }) {
  const ready = useAppSelector(selectHydrated);
  const all = useAppSelector(selectCartLines);
  const lines = all.filter((l) => l.kind === "product");
  const key = lines.map((l) => `${l.refId}:${l.quantity}`).join(",");
  const [cart, setCart] = useState<ServerCart | null>(null);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<"ship" | "pickup">("ship");
  const [addr, setAddr] = useState<Addr>({
    line1: defaultAddress?.line1 ?? "",
    city: defaultAddress?.city ?? "",
    state: defaultAddress?.state ?? "",
    postalCode: defaultAddress?.postalCode ?? "",
  });
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const synced = useRef("");

  // Mirror the browser cart to the server cart and show the server's own prices.
  useEffect(() => {
    if (!ready || lines.length === 0 || synced.current === key) return;
    synced.current = key;
    let live = true;
    syncCart(lines.map((l) => ({ productId: l.refId, quantity: l.quantity }))).then((r) => {
      if (!live) return;
      if (r.ok) {
        setCart(r.data as ServerCart);
        setLoadError("");
      } else setLoadError(r.error);
    });
    return () => {
      live = false;
      synced.current = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  if (!ready) return <div className="h-96 animate-pulse rounded-md bg-bone" aria-busy="true" aria-label="Loading checkout" />;
  if (lines.length === 0)
    return (
      <EmptyState
        icon={<Package className="h-10 w-10" />}
        title="Nothing to check out yet"
        description="Your cart has no products. Add something first and come back."
        action={<ButtonLink href="/parts">Shop parts</ButtonLink>}
      />
    );

  const subtotal = cart?.subtotal ?? 0;
  const bad = cart?.lines.filter((l) => l.available < l.quantity) ?? [];
  const media = (id: string) => lines.find((l) => l.refId === id)?.media;

  const apply = () => {
    setCouponError("");
    start(async () => {
      const r = await previewCoupon(code.trim());
      if (r.ok) setCoupon({ code: r.data.code, discount: r.data.discount / 100 });
      else setCouponError(r.error);
    });
  };

  const place = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (mode === "ship") {
      if (!addr.line1.trim()) e.line1 = "Enter your street address.";
      if (!addr.city.trim()) e.city = "Enter your city.";
      if (!addr.state.trim()) e.state = "Enter your state.";
      if (!/^\d{5}(-\d{4})?$/.test(addr.postalCode.trim())) e.postalCode = "Enter a 5-digit ZIP code.";
    }
    if (!agree) e.agree = "Please accept the terms to place your order.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setError("");
    start(async () => {
      const r = await placeOrder({
        lines: lines.map((l) => ({ productId: l.refId, quantity: l.quantity })),
        fulfilment: mode,
        address: mode === "ship" ? addr : undefined,
        couponCode: coupon?.code,
      });
      if (r && !r.ok) setError(r.error);
    });
  };

  const set = (k: keyof Addr, upper = false) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = upper ? e.target.value.toUpperCase() : e.target.value;
    setAddr((a) => ({ ...a, [k]: v }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };

  const summary = (
    <>
      <ul className="divide-y divide-line">
        {(cart?.lines ?? []).map((l) => (
          <li key={l.productId} className="flex gap-3 py-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-sm bg-bone">
              <Media mediaKey={l.media ?? media(l.productId) ?? "part-brake"} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{l.name}</p>
              <p className="text-xs text-muted">
                Qty {l.quantity} · {formatPrice(l.unitPrice / 100, { cents: true })}
              </p>
            </div>
            <p className="tabular text-sm font-semibold">{formatPrice(l.lineTotal / 100, { cents: true })}</p>
          </li>
        ))}
      </ul>
      {!cart && !loadError && <div className="h-24 animate-pulse rounded-md bg-bone" aria-busy="true" />}
      {cart && (
        <div className="mt-4 border-t border-line pt-4">
          <TotalsRows subtotal={subtotal / 100} discount={coupon?.discount} couponCode={coupon?.code} pickup={mode === "pickup"} />
        </div>
      )}
    </>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_400px] lg:items-start">
      <form onSubmit={place} noValidate className="min-w-0 space-y-8">
        {loadError && (
          <p role="alert" className="rounded-md border border-signal/40 bg-signal-soft p-3 text-sm text-signal">
            {loadError}
          </p>
        )}
        {bad.length > 0 && (
          <p role="alert" className="rounded-md border border-signal/40 bg-signal-soft p-3 text-sm text-signal">
            Not enough stock for {bad.map((b) => b.name).join(", ")}. Adjust quantities in your{" "}
            <Link href="/cart" className="underline">
              cart
            </Link>
            .
          </p>
        )}

        <fieldset className="space-y-5">
          <legend className="display mb-5 text-3xl">Delivery</legend>
          <div role="radiogroup" aria-label="Delivery method" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                { v: "ship", title: "Ship to address", desc: "Standard delivery in 3–5 business days.", icon: Package },
                { v: "pickup", title: "Pick up at the branch", desc: "Free. The store assigns the branch that holds your items.", icon: MapPin },
              ] as const
            ).map(({ v, title, desc, icon: Icon }) => (
              <label
                key={v}
                className={cn("flex cursor-pointer gap-3 rounded-md border p-4 transition-colors", mode === v ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink/40")}
              >
                <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="mt-1 accent-[#16181c]" />
                <span>
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon className="h-4 w-4 text-brass-strong" aria-hidden="true" /> {title}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{desc}</span>
                </span>
              </label>
            ))}
          </div>
          {mode === "ship" && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-6">
              <TextField className="sm:col-span-6" label="Street address" autoComplete="address-line1" value={addr.line1} onChange={set("line1")} error={errors.line1} />
              <TextField className="sm:col-span-3" label="City" autoComplete="address-level2" value={addr.city} onChange={set("city")} error={errors.city} />
              <TextField className="sm:col-span-1" label="State" autoComplete="address-level1" maxLength={2} value={addr.state} onChange={set("state", true)} error={errors.state} />
              <TextField className="sm:col-span-2" label="ZIP" autoComplete="postal-code" inputMode="numeric" value={addr.postalCode} onChange={set("postalCode")} error={errors.postalCode} />
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="display mb-3 text-3xl">Coupon</legend>
          {coupon ? (
            <div className="flex items-center justify-between rounded-sm bg-trail-soft px-3 py-2 text-sm text-trail">
              <span className="flex items-center gap-2 font-semibold">
                <Tag className="h-4 w-4" aria-hidden="true" /> {coupon.code} applied
              </span>
              <button type="button" className="text-xs underline" onClick={() => setCoupon(null)}>
                Remove
              </button>
            </div>
          ) : (
            <div className="flex max-w-sm gap-2">
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setCouponError("");
                }}
                aria-label="Coupon code"
                autoComplete="off"
                className="field-light h-11 min-w-0 flex-1 uppercase"
                placeholder="Coupon code"
              />
              <Button variant="outline" disabled={!code.trim() || pending || !cart} onClick={apply}>
                Apply
              </Button>
            </div>
          )}
          {couponError && (
            <p role="alert" className="text-xs font-medium text-signal">
              {couponError}
            </p>
          )}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display mb-3 text-3xl">Payment</legend>
          <div className="rounded-md border border-line bg-white p-6">
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="h-4 w-4 text-brass-strong" aria-hidden="true" /> Secure payment
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              After placing the order you continue to payment. CycleHub never sees or stores your card details. In test mode no real card is charged.
            </p>
          </div>
          <CheckboxField
            label={
              <>
                I agree to the{" "}
                <Link href="/legal/terms" className="underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/legal/rental-policy" className="underline">
                  Rental policy
                </Link>
                .
              </>
            }
            checked={agree}
            onChange={(e) => {
              setAgree(e.target.checked);
              setErrors((x) => ({ ...x, agree: "" }));
            }}
            error={errors.agree}
          />
        </fieldset>

        {error && (
          <p role="alert" className="rounded-md border border-signal/40 bg-signal-soft p-3 text-sm text-signal">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/cart" className="text-sm font-semibold text-brass-strong hover:underline">
            Back to cart
          </Link>
          <Button type="submit" size="lg" disabled={pending || !cart || bad.length > 0}>
            <Lock className="h-4 w-4" /> {pending ? "Working…" : "Place order"}
          </Button>
        </div>
      </form>

      <aside aria-label="Order summary" className="rounded-md border border-line bg-white p-6 lg:sticky lg:top-28">
        <h2 className="display mb-3 text-3xl">Order summary</h2>
        {summary}
      </aside>
    </div>
  );
}
