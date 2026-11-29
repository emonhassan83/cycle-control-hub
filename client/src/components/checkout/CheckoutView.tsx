"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Lock, MapPin, Package, ShieldCheck } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { cn, formatPrice } from "@/lib/utils";
import { clearCart, selectCartLines } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { Branch, CartLine } from "@/types";
import { CheckboxField, emailRe, phoneOk, SelectField, TextField } from "./Fields";
import { computeTotals } from "./pricing";
import { setPromoApplied, useCartReady, usePromoApplied } from "./store";
import { TotalsRows } from "./TotalsRows";

type Step = 0 | 1 | 2;
const STEPS = ["Contact", "Fulfilment", "Payment"] as const;

interface FormState {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  createAccount: boolean;
  password: string;
  mode: "ship" | "pickup";
  address: string;
  city: string;
  state: string;
  zip: string;
  branchId: string;
}

const initial: FormState = {
  email: "",
  firstName: "",
  lastName: "",
  phone: "",
  createAccount: false,
  password: "",
  mode: "ship",
  address: "",
  city: "",
  state: "",
  zip: "",
  branchId: "",
};

type Errors = Partial<Record<keyof FormState, string>>;

function validate(step: Step, f: FormState, needsFulfilment: boolean): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!f.firstName.trim()) e.firstName = "Enter your first name.";
    if (!f.lastName.trim()) e.lastName = "Enter your last name.";
    if (!emailRe.test(f.email.trim())) e.email = "Enter a valid email address.";
    if (!phoneOk(f.phone)) e.phone = "Enter a phone number with at least 10 digits.";
    if (f.createAccount && f.password.length < 8) e.password = "Use at least 8 characters.";
  }
  if (step === 1 && needsFulfilment) {
    if (f.mode === "ship") {
      if (!f.address.trim()) e.address = "Enter your street address.";
      if (!f.city.trim()) e.city = "Enter your city.";
      if (!f.state.trim()) e.state = "Enter your state.";
      if (!/^\d{5}(-\d{4})?$/.test(f.zip.trim())) e.zip = "Enter a 5-digit ZIP code.";
    } else if (!f.branchId) e.branchId = "Choose a branch for pickup.";
  }
  return e;
}

function SummaryBody({ lines, t, pickup }: { lines: CartLine[]; t: ReturnType<typeof computeTotals>; pickup: boolean }) {
  return (
    <>
      <ul className="divide-y divide-line">
        {lines.map((l) => (
          <li key={l.id} className="flex gap-3 py-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-sm bg-bone">
              <Media mediaKey={l.media} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{l.title}</p>
              <p className="text-xs text-muted">Qty {l.quantity}{l.subtitle ? ` · ${l.subtitle}` : ""}</p>
            </div>
            <p className="tabular text-sm font-semibold">{formatPrice(l.unitPrice * l.quantity, { cents: true })}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-line pt-4">
        <TotalsRows t={t} pickup={pickup} />
      </div>
    </>
  );
}

export function CheckoutView({ branches }: { branches: Branch[] }) {
  const ready = useCartReady();
  const lines = useAppSelector(selectCartLines);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const promo = usePromoApplied();
  const [step, setStep] = useState<Step>(0);
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [placing, setPlacing] = useState(false);
  const [agree, setAgree] = useState(false);
  const [agreeErr, setAgreeErr] = useState("");

  if (!ready || placing) {
    return (
      <div className="h-96 animate-pulse rounded-md bg-bone" aria-busy="true" aria-label={placing ? "Placing your order" : "Loading checkout"} />
    );
  }

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={<Package className="h-10 w-10" />}
        title="Nothing to check out yet"
        description="Your cart is empty. Add something first and come back."
        action={<ButtonLink href="/parts">Shop parts</ButtonLink>}
      />
    );
  }

  const hasProducts = lines.some((l) => l.kind === "product");
  const pickup = hasProducts && form.mode === "pickup";
  const t = computeTotals(lines, { promo, pickup });
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const next = () => {
    const e = validate(step, form, hasProducts);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => Math.min(2, s + 1) as Step);
  };

  const place = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (step < 2) return next();
    if (!agree) {
      setAgreeErr("Please accept the terms to place your order.");
      return;
    }
    setPlacing(true);
    const ref = `CH-O-${Math.floor(1000 + Math.random() * 9000)}`;
    dispatch(clearCart());
    setPromoApplied(false);
    router.push(`/checkout/success?order=${ref}`);
  };

  const summary = <SummaryBody lines={lines} t={t} pickup={pickup} />;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_400px] lg:items-start">
      <div className="lg:hidden">
        <details className="group rounded-md border border-line bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              Order summary <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </span>
            <span className="tabular text-base font-bold">{formatPrice(t.total, { cents: true })}</span>
          </summary>
          <div className="border-t border-line p-4">{summary}</div>
        </details>
      </div>

      <form onSubmit={place} noValidate className="min-w-0">
        <ol className="mb-8 flex items-center gap-2" aria-label="Checkout steps">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  i < step ? "bg-trail text-white" : i === step ? "bg-ink text-white" : "bg-bone text-muted",
                )}
              >
                {i < step ? <Check className="h-3.5 w-3.5" aria-label="Completed" /> : i + 1}
              </span>
              <span className={cn("hidden text-xs font-semibold uppercase tracking-[0.08em] sm:inline", i === step ? "text-ink" : "text-muted")}>{label}</span>
              {i < 2 && <span className="h-px flex-1 bg-line" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <fieldset className="space-y-5">
            <legend className="display mb-5 text-3xl">Contact</legend>
            <p className="text-sm text-muted">
              Checking out as a guest. Already have an account? <Link href="/login" className="font-semibold text-brass-strong underline">Sign in</Link>
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <TextField label="First name" autoComplete="given-name" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} error={errors.firstName} />
              <TextField label="Last name" autoComplete="family-name" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} error={errors.lastName} />
              <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} error={errors.email} />
              <TextField label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} error={errors.phone} hint="For pickup and delivery updates." />
            </div>
            <CheckboxField
              label="Create an account to track orders and save bikes to My Garage"
              checked={form.createAccount}
              onChange={(e) => set("createAccount", e.target.checked)}
            />
            {form.createAccount && (
              <TextField
                label="Password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                error={errors.password}
                hint="At least 8 characters. Demo only, nothing is stored."
                className="sm:max-w-sm"
              />
            )}
          </fieldset>
        )}

        {step === 1 && (
          <fieldset className="space-y-5">
            <legend className="display mb-5 text-3xl">Fulfilment</legend>
            {!hasProducts ? (
              <p className="rounded-md border border-line bg-white p-5 text-sm text-muted">
                Your cart has no shippable items. Rental deposits and services are handled at your branch, so there&apos;s nothing to ship.
              </p>
            ) : (
              <>
                <div role="radiogroup" aria-label="Delivery method" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      { v: "ship", title: "Ship to address", desc: "Standard delivery in 3–5 business days.", icon: Package },
                      { v: "pickup", title: "Pick up at a branch", desc: "Free. Ready within 2 hours, parts and gear only.", icon: MapPin },
                    ] as const
                  ).map(({ v, title, desc, icon: Icon }) => (
                    <label
                      key={v}
                      className={cn(
                        "flex cursor-pointer gap-3 rounded-md border p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brass",
                        form.mode === v ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink/40",
                      )}
                    >
                      <input type="radio" name="mode" value={v} checked={form.mode === v} onChange={() => set("mode", v)} className="mt-1 accent-[#16181c]" />
                      <span>
                        <span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-brass-strong" aria-hidden="true" /> {title}</span>
                        <span className="mt-1 block text-sm text-muted">{desc}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {form.mode === "ship" ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-6">
                    <TextField className="sm:col-span-6" label="Street address" autoComplete="address-line1" value={form.address} onChange={(e) => set("address", e.target.value)} error={errors.address} />
                    <TextField className="sm:col-span-3" label="City" autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} error={errors.city} />
                    <TextField className="sm:col-span-1" label="State" autoComplete="address-level1" maxLength={2} value={form.state} onChange={(e) => set("state", e.target.value.toUpperCase())} error={errors.state} />
                    <TextField className="sm:col-span-2" label="ZIP" autoComplete="postal-code" inputMode="numeric" value={form.zip} onChange={(e) => set("zip", e.target.value)} error={errors.zip} />
                  </div>
                ) : (
                  <SelectField label="Pickup branch" value={form.branchId} onChange={(e) => set("branchId", e.target.value)} error={errors.branchId}>
                    <option value="">Choose a branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} — {b.city}, {b.state}</option>
                    ))}
                  </SelectField>
                )}
              </>
            )}
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="space-y-5">
            <legend className="display mb-5 text-3xl">Payment</legend>
            <div className="rounded-md border border-line bg-white p-6">
              <p className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4 text-brass-strong" aria-hidden="true" /> Secure payment with Stripe Checkout</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                In Phase 3 you&apos;ll be redirected to Stripe Checkout (test mode) to pay. CycleHub never sees or stores your card details,
                so there are no card fields here. For now, placing this order simulates a successful payment.
              </p>
              {lines.some((l) => l.kind === "rental") && (
                <p className="mt-3 flex gap-2 text-sm text-muted">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" />
                  Rental security deposits are an authorisation hold on your card, released after the bike is returned.
                </p>
              )}
            </div>
            <dl className="grid grid-cols-1 gap-4 rounded-md border border-line bg-white p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Contact</dt>
                <dd className="mt-1">{form.firstName} {form.lastName}<br />{form.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{hasProducts ? (pickup ? "Pickup" : "Ship to") : "Fulfilment"}</dt>
                <dd className="mt-1">
                  {!hasProducts
                    ? "Handled at your branch"
                    : pickup
                      ? branches.find((b) => b.id === form.branchId)?.name
                      : `${form.address}, ${form.city}, ${form.state} ${form.zip}`}
                </dd>
              </div>
            </dl>
            <CheckboxField
              label={<>I agree to the <Link href="/legal/terms" className="underline">Terms</Link> and <Link href="/legal/rental-policy" className="underline">Rental policy</Link>.</>}
              checked={agree}
              onChange={(e) => {
                setAgree(e.target.checked);
                setAgreeErr("");
              }}
              error={agreeErr}
            />
          </fieldset>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1) as Step)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          ) : (
            <Link href="/cart" className="text-sm font-semibold text-brass-strong hover:underline">Back to cart</Link>
          )}
          {step < 2 ? (
            <Button size="lg" onClick={next}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" size="lg">
              <Lock className="h-4 w-4" /> Place order · {formatPrice(t.total, { cents: true })}
            </Button>
          )}
        </div>
      </form>

      <aside aria-label="Order summary" className="hidden rounded-md border border-line bg-white p-6 lg:sticky lg:top-28 lg:block">
        <h2 className="display mb-3 text-3xl">Order summary</h2>
        {summary}
      </aside>
    </div>
  );
}
