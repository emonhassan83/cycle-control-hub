"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Steps } from "antd";
import { ArrowLeft, ArrowRight, Check, CreditCard, Info, MapPin } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button } from "@/components/ui/Button";
import { createRentalBooking, quoteRental } from "@/lib/actions/storefront";
import { cn, formatPrice } from "@/lib/utils";
import type { Branch, InsuranceOption, InsuranceTier, MotorcycleModel, RentalAddOn, RentalOffer } from "@/types";
import { AvailabilityCalendar } from "./AvailabilityCalendar";
import { fmtDay, rentalDays } from "./dates";
import { PriceBreakdown } from "./PriceBreakdown";
import type { Quote } from "./pricing";

interface Props {
  model: MotorcycleModel;
  offers: { offer: RentalOffer; branch: Branch }[];
  insuranceOptions: InsuranceOption[];
  addOns: RentalAddOn[];
  pickupTimes: string[];
  rider: { name: string; email: string; dateOfBirth: string; licenceNumber: string; licenceState: string; licenceVerified: boolean };
  initial: { offerId: string; start: string; end: string; insurance: InsuranceTier; addons: string[] };
}

const STEPS = ["Trip", "Protection", "Review & pay"];

const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

export function BookingFlow({ model, offers, insuranceOptions, addOns, pickupTimes, rider, initial }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(initial.start && initial.end ? 1 : 0);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [insurance, setInsurance] = useState<InsuranceTier>(
    insuranceOptions.some((i) => i.tier === initial.insurance) ? initial.insurance : (insuranceOptions[0]?.tier ?? "basic"),
  );
  const [picked, setPicked] = useState<string[]>(initial.addons.filter((c) => addOns.some((a) => a.id === c)));
  const [pickupTime, setPickupTime] = useState(pickupTimes[0] ?? "09:00");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const active = offers.find((o) => o.offer.id === initial.offerId) ?? offers[0];
  const { offer, branch } = active;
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

  const profileHref = "/account/profile";
  const profileIncomplete = !rider.dateOfBirth || !rider.licenceNumber;

  const next = () => {
    if (step === 0 && !ready) return setError("Choose your pickup and return dates.");
    setError("");
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function pay() {
    if (!agree) return setError("Please accept the rental agreement to continue.");
    setError("");
    setSubmitting(true);
    const r = await createRentalBooking({ rateId: offer.id, start, end, insurance, addOnCodes: picked, pickupTime });
    if (!r.ok) {
      setSubmitting(false);
      setError(r.error);
      return;
    }
    if (/^https?:\/\//.test(r.data.redirectTo)) window.location.href = r.data.redirectTo;
    else router.push(r.data.redirectTo);
  }

  const apiErrorNeedsProfile = /birth|age|licen[cs]e/i.test(error);

  return (
    <div>
      <Steps current={step} size="small" items={STEPS.map((title) => ({ title }))} className="mb-10" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {step === 0 && (
            <section aria-labelledby="s-trip">
              <h2 id="s-trip" className="display text-4xl">Your trip</h2>
              {offers.length > 1 && (
                <div className="mt-6 max-w-md">
                  <label htmlFor="b-branch" className="eyebrow mb-1.5 block text-muted">Pickup &amp; return branch</label>
                  <select id="b-branch" className="field-light w-full" value={offer.id} onChange={(e) => router.replace(`/rentals/book?offer=${e.target.value}`)}>
                    {offers.map((o) => <option key={o.offer.id} value={o.offer.id}>{o.branch.name} · {formatPrice(o.offer.dailyRate)}/day</option>)}
                  </select>
                </div>
              )}
              <div className="mt-6 rounded-md border border-line bg-white p-4 sm:p-6">
                <AvailabilityCalendar offerId={offer.id} start={start} end={end} onChange={(s, e) => { setStart(s); setEnd(e); setError(""); }} />
              </div>
              <p className="mt-4 flex gap-2 text-xs text-muted"><Info className="h-4 w-4 shrink-0" aria-hidden="true" />Round trip only: return to {branch.name}. The return day is not charged. {offer.mileageLimitPerDay} mi/day included, then ${offer.overagePerMile.toFixed(2)}/mi.</p>
            </section>
          )}

          {step === 1 && (
            <section aria-labelledby="s-prot" className="space-y-8">
              <div>
                <h2 id="s-prot" className="display text-4xl">Protection</h2>
                <div role="radiogroup" aria-labelledby="s-prot" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {insuranceOptions.map((o) => (
                    <button key={o.tier} type="button" role="radio" aria-checked={insurance === o.tier} onClick={() => setInsurance(o.tier)}
                      className={cn("rounded-md border bg-white p-5 text-left", insurance === o.tier ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/50")}>
                      <span className="flex justify-between font-bold">{o.name}<span className="tabular text-sm">{formatPrice(o.pricePerDay)}/day</span></span>
                      <span className="mt-1 block text-xs text-muted">{formatPrice(o.deductible)} deductible</span>
                      <ul className="mt-3 space-y-1 text-sm">{o.coverage.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-trail" aria-hidden="true" />{c}</li>)}</ul>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="display text-3xl">Add-ons</h3>
                <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {addOns.map((a) => {
                    const on = picked.includes(a.id);
                    return (
                      <li key={a.id}>
                        <label className={cn("flex h-full cursor-pointer gap-3 rounded-md border bg-white p-4", on ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/50")}>
                          <input type="checkbox" className="mt-1 h-4 w-4 accent-[#16181c]" checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id]))} />
                          <span className="flex-1"><span className="flex justify-between gap-2 text-sm font-semibold">{a.name}<span className="tabular">{formatPrice(a.pricePerDay)}/day</span></span><span className="block text-xs text-muted">{a.description}</span></span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="max-w-xs">
                <label htmlFor="pickup-time" className="eyebrow mb-1.5 block text-muted">Pickup time</label>
                <select id="pickup-time" className="field-light w-full" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)}>
                  {pickupTimes.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                </select>
              </div>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="s-pay">
              <h2 id="s-pay" className="display text-4xl">Review &amp; pay</h2>
              <div className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-md border border-line bg-white p-5">
                  <p className="eyebrow text-muted">Rider</p>
                  <p className="mt-1 font-semibold">{rider.name}</p>
                  <p className="text-muted">{rider.email}</p>
                  <p className="text-muted">Born {rider.dateOfBirth ? fmtDay(rider.dateOfBirth.slice(0, 10), { month: "short", day: "numeric", year: "numeric" }) : "not provided"}</p>
                  <p className="text-muted">Licence {rider.licenceNumber ? `${rider.licenceState} ${rider.licenceNumber}` : "not provided"}{rider.licenceNumber && !rider.licenceVerified ? " (verified at pickup)" : ""}</p>
                  <Link href={profileHref} className="mt-2 inline-block text-xs font-semibold underline underline-offset-2 hover:text-brass-strong">Edit profile</Link>
                </div>
                <div className="rounded-md border border-line bg-white p-5">
                  <p className="eyebrow text-muted">Trip</p>
                  <p className="mt-1 font-semibold">{fmtDay(start)} → {fmtDay(end)} · {days} {days === 1 ? "day" : "days"}</p>
                  <p className="text-muted">{branch.name} · pickup {fmtTime(pickupTime)}</p>
                  <p className="text-muted">{insuranceOptions.find((i) => i.tier === insurance)?.name}</p>
                </div>
              </div>
              {profileIncomplete && (
                <p role="alert" className="mt-4 rounded-md border border-signal/30 bg-signal-soft p-4 text-sm">
                  Your date of birth and licence details are needed to book. <Link href={profileHref} className="font-semibold underline">Complete your profile</Link> first.
                </p>
              )}
              <div className="mt-6 rounded-md border border-brass/50 bg-brass-soft/50 p-5 text-sm">
                <p className="font-bold">How the deposit works</p>
                <p className="mt-1 text-muted">Today you pay {quote ? formatPrice(quote.total) : "the rental total"}. At pickup we place a {formatPrice(offer.deposit)} hold on your card (an authorisation, not a charge). It is released after the bike is returned undamaged and within the mileage limit.</p>
              </div>
              <div className="mt-6">
                <label className="flex cursor-pointer gap-3 text-sm">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[#16181c]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>I have read and accept the <Link href="/legal/rental-policy" className="font-semibold underline underline-offset-2 hover:text-brass-strong" target="_blank">rental agreement &amp; policy</Link>, including the security deposit hold and {offer.mileageLimitPerDay} mi/day limit.</span>
                </label>
              </div>
              <div className="mt-6 rounded-md bg-asphalt p-5 text-white">
                <p className="eyebrow flex items-center gap-2 text-brass"><CreditCard className="h-4 w-4" /> Secure payment · test mode</p>
                <p className="mt-2 text-sm text-white/70">You&apos;ll confirm payment on the next screen. Your bike is held for 30 minutes.</p>
                <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={pay} disabled={submitting || !ready || profileIncomplete}>
                  {submitting ? "Reserving…" : `Continue to payment${quote ? ` · ${formatPrice(quote.total)}` : ""}`}
                </Button>
              </div>
            </section>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-md border border-signal/30 bg-signal-soft p-4 text-sm font-medium text-signal">
              {error}
              {apiErrorNeedsProfile && <> <Link href={profileHref} className="underline">Update your profile</Link>.</>}
            </p>
          )}

          <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
            {step > 0 ? <Button variant="outline" onClick={() => { setError(""); setStep((s) => s - 1); }}><ArrowLeft className="h-4 w-4" /> Back</Button> : <span />}
            {step < 2 && <Button onClick={next}>Continue <ArrowRight className="h-4 w-4" /></Button>}
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
          <div className="overflow-hidden rounded-md border border-line bg-white">
            <div className="relative aspect-[16/9]"><Media mediaKey={model.media} sizes="380px" /></div>
            <div className="p-5">
              <p className="eyebrow text-muted">{model.make}</p>
              <h3 className="text-lg font-bold">{model.model}</h3>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{branch.name}</p>
              {ready ? (
                <div className="mt-4 border-t border-line pt-4">
                  <p className="mb-2 text-sm font-semibold">{fmtDay(start)} → {fmtDay(end)}</p>
                  {quote ? <PriceBreakdown quote={quote} /> : quoteError ? <p role="alert" className="text-sm text-signal">{quoteError}</p> : <p className="text-sm text-muted">Calculating price…</p>}
                </div>
              ) : <p className="mt-4 text-sm text-muted">Choose dates to see pricing.</p>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
