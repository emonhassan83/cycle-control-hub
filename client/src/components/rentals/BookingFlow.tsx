"use client";

import Link from "next/link";
import { useState } from "react";
import { Steps, Upload } from "antd";
import type { UploadFile } from "antd";
import { ArrowLeft, ArrowRight, Check, CreditCard, FileUp, Info, MapPin } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn, formatPrice } from "@/lib/utils";
import type { Branch, InsuranceOption, InsuranceTier, MotorcycleModel, RentalAddOn, RentalOffer } from "@/types";
import { AvailabilityCalendar } from "./AvailabilityCalendar";
import { fmtDay, rangeHasBooked, rentalDays } from "./dates";
import { PickupPass } from "./PickupPass";
import { PriceBreakdown } from "./PriceBreakdown";
import { buildQuote } from "./pricing";

interface Props {
  model: MotorcycleModel;
  offers: { offer: RentalOffer; branch: Branch }[];
  insuranceOptions: InsuranceOption[];
  addOns: RentalAddOn[];
  initial: { offerId: string; start: string; end: string; insurance: InsuranceTier; addons: string[] };
}

interface Rider {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dob: string;
  licenseNumber: string;
  licenseState: string;
}

const emptyRider: Rider = { firstName: "", lastName: "", email: "", phone: "", dob: "", licenseNumber: "", licenseState: "" };
const STEPS = ["Trip", "Protection", "Rider", "Review & pay"];
const STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

function ageAt(dob: string, onDate: string) {
  const b = new Date(`${dob}T12:00:00`);
  const d = new Date(`${onDate}T12:00:00`);
  let age = d.getFullYear() - b.getFullYear();
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) age--;
  return age;
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="eyebrow mb-1.5 block text-muted">{label}</label>
      {children}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-signal">{error}</p>}
    </div>
  );
}

export function BookingFlow({ model, offers, insuranceOptions, addOns, initial }: Props) {
  const [step, setStep] = useState(initial.start && initial.end ? 1 : 0);
  const [offerId, setOfferId] = useState(initial.offerId);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [insurance, setInsurance] = useState<InsuranceTier>(initial.insurance);
  const [picked, setPicked] = useState<string[]>(initial.addons);
  const [rider, setRider] = useState<Rider>(emptyRider);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reference, setReference] = useState("");

  const active = offers.find((o) => o.offer.id === offerId) ?? offers[0];
  const { offer, branch } = active;
  const ready = Boolean(start && end);
  const days = ready ? rentalDays(start, end) : 0;
  const quote = buildQuote({ offer, days, insurance, addOnIds: picked, insuranceOptions, addOns });

  const set = (k: keyof Rider) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setRider((r) => ({ ...r, [k]: e.target.value }));
  const fieldProps = (k: keyof Rider) => ({ "aria-invalid": Boolean(errors[k]) || undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });

  function validate(s: number) {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!ready) e.dates = "Choose your pickup and return dates.";
      else if (rangeHasBooked(offer.id, start, end, offer.unitsAvailable)) e.dates = "Some of those days are booked. Pick another range.";
    }
    if (s === 2) {
      if (!rider.firstName.trim()) e.firstName = "Enter your first name.";
      if (!rider.lastName.trim()) e.lastName = "Enter your last name.";
      if (!/^\S+@\S+\.\S+$/.test(rider.email)) e.email = "Enter a valid email address.";
      if (rider.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a phone number with at least 10 digits.";
      if (!rider.dob) e.dob = "Enter your date of birth.";
      else if (ageAt(rider.dob, start) < offer.minAge) e.dob = `Riders must be at least ${offer.minAge} on the pickup date.`;
      if (rider.licenseNumber.trim().length < 5) e.licenseNumber = "Enter your licence number.";
      if (!rider.licenseState) e.licenseState = "Select the issuing state.";
      if (!agree) e.agree = "Please accept the rental agreement to continue.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const next = () => { if (validate(step)) { setStep((s) => s + 1); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  const back = () => { setErrors({}); setStep((s) => s - 1); };

  function pay() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    setReference(`CH-R-${Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- confirmation ---------------- */
  if (reference) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center gap-3 text-trail">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-trail-soft"><Check className="h-5 w-5" /></span>
          <p className="eyebrow">Booking confirmed (demo)</p>
        </div>
        <h2 className="display mt-4 text-4xl sm:text-6xl">You&apos;re riding, {rider.firstName}.</h2>
        <p className="mt-3 text-muted">A confirmation would be emailed to {rider.email}. This is a Phase 1 demo; nothing was charged.</p>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
          <div className="rounded-md border border-line bg-white p-6">
            <p className="eyebrow text-muted">Booking reference</p>
            <p className="tabular mt-1 text-3xl font-bold tracking-wider">{reference}</p>
            <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">Motorcycle</dt><dd className="font-semibold">{model.make} {model.model}</dd></div>
              <div><dt className="text-muted">Pickup &amp; return</dt><dd className="font-semibold">{branch.name}</dd></div>
              <div><dt className="text-muted">Dates</dt><dd className="font-semibold">{fmtDay(start, { month: "short", day: "numeric", year: "numeric" })} → {fmtDay(end, { month: "short", day: "numeric", year: "numeric" })}</dd></div>
              <div><dt className="text-muted">Total</dt><dd className="font-semibold">{formatPrice(quote.total)}</dd></div>
            </dl>
          </div>
          <figure className="mx-auto rounded-md border border-line bg-white p-4 text-center">
            <PickupPass reference={reference} />
            <figcaption className="eyebrow mt-3 text-muted">Sample pass</figcaption>
          </figure>
        </div>
        <section className="mt-10" aria-labelledby="next-steps">
          <h3 id="next-steps" className="display text-3xl">What happens next</h3>
          <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              ["Bring your documents", `Your motorcycle licence and a card in your name. We verify them at ${branch.city}.`],
              ["Show your pass", "Scan the QR pass at the counter for express pickup. A real code arrives with live bookings."],
              ["Deposit hold & ride", `A ${formatPrice(offer.deposit)} hold is placed on your card and released after return.`],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-md bg-bone p-5">
                <span className="display text-3xl text-brass-strong">0{i + 1}</span>
                <p className="mt-2 font-bold">{t}</p>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/rentals">Browse more rentals</ButtonLink>
          <ButtonLink href="/" variant="outline">Back to home</ButtonLink>
        </div>
      </div>
    );
  }

  /* ---------------- stepper ---------------- */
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
                  <Field id="b-branch" label="Pickup & return branch">
                    <select id="b-branch" className="field-light w-full" value={offer.id} onChange={(e) => { setOfferId(e.target.value); setStart(""); setEnd(""); }}>
                      {offers.map((o) => <option key={o.offer.id} value={o.offer.id}>{o.branch.name} · {formatPrice(o.offer.dailyRate)}/day</option>)}
                    </select>
                  </Field>
                </div>
              )}
              <div className="mt-6 rounded-md border border-line bg-white p-4 sm:p-6">
                <AvailabilityCalendar offerId={offer.id} unitsAvailable={offer.unitsAvailable} start={start} end={end} onChange={(s, e) => { setStart(s); setEnd(e); setErrors({}); }} />
              </div>
              {errors.dates && <p role="alert" className="mt-3 text-sm font-medium text-signal">{errors.dates}</p>}
              <p className="mt-4 flex gap-2 text-xs text-muted"><Info className="h-4 w-4 shrink-0" aria-hidden="true" />Round trip only: return to {branch.name}. {offer.mileageLimitPerDay} mi/day included, then ${offer.overagePerMile.toFixed(2)}/mi.</p>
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
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="s-rider">
              <h2 id="s-rider" className="display text-4xl">Rider details</h2>
              <p className="mt-2 text-sm text-muted">Must match your motorcycle licence. Minimum age {offer.minAge}.</p>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="firstName" label="First name" error={errors.firstName}><input id="firstName" autoComplete="given-name" className="field-light w-full" value={rider.firstName} onChange={set("firstName")} {...fieldProps("firstName")} /></Field>
                <Field id="lastName" label="Last name" error={errors.lastName}><input id="lastName" autoComplete="family-name" className="field-light w-full" value={rider.lastName} onChange={set("lastName")} {...fieldProps("lastName")} /></Field>
                <Field id="email" label="Email" error={errors.email}><input id="email" type="email" autoComplete="email" className="field-light w-full" value={rider.email} onChange={set("email")} {...fieldProps("email")} /></Field>
                <Field id="phone" label="Phone" error={errors.phone}><input id="phone" type="tel" autoComplete="tel" className="field-light w-full" value={rider.phone} onChange={set("phone")} {...fieldProps("phone")} /></Field>
                <Field id="dob" label="Date of birth" error={errors.dob}><input id="dob" type="date" autoComplete="bday" className="field-light w-full" value={rider.dob} onChange={set("dob")} {...fieldProps("dob")} /></Field>
                <div className="grid grid-cols-[1fr_5.5rem] gap-3">
                  <Field id="licenseNumber" label="Licence number" error={errors.licenseNumber}><input id="licenseNumber" className="field-light w-full" value={rider.licenseNumber} onChange={set("licenseNumber")} {...fieldProps("licenseNumber")} /></Field>
                  <Field id="licenseState" label="State" error={errors.licenseState}>
                    <select id="licenseState" className="field-light w-full !px-3" value={rider.licenseState} onChange={set("licenseState")} {...fieldProps("licenseState")}>
                      <option value="">--</option>
                      {STATES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
              <div className="mt-6">
                <p className="eyebrow mb-1.5 text-muted">Licence photo (optional now, verified at pickup)</p>
                <Upload.Dragger
                  accept="image/*,.pdf"
                  maxCount={1}
                  fileList={files}
                  beforeUpload={() => false}
                  onChange={({ fileList }) => setFiles(fileList.slice(-1))}
                >
                  <FileUp className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold">Drop a photo of your licence or click to browse</p>
                  <p className="text-xs text-muted">Stays in your browser in this demo. Nothing is uploaded.</p>
                </Upload.Dragger>
              </div>
              <div className="mt-6">
                <label className="flex cursor-pointer gap-3 text-sm">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[#16181c]" checked={agree} onChange={(e) => setAgree(e.target.checked)} aria-invalid={Boolean(errors.agree) || undefined} aria-describedby={errors.agree ? "agree-err" : undefined} />
                  <span>I have read and accept the <Link href="/legal/rental-policy" className="font-semibold underline underline-offset-2 hover:text-brass-strong" target="_blank">rental agreement &amp; policy</Link>, including the security deposit hold and {offer.mileageLimitPerDay} mi/day limit.</span>
                </label>
                {errors.agree && <p id="agree-err" role="alert" className="mt-1 text-xs font-medium text-signal">{errors.agree}</p>}
              </div>
            </section>
          )}

          {step === 3 && (
            <section aria-labelledby="s-pay">
              <h2 id="s-pay" className="display text-4xl">Review &amp; pay</h2>
              <div className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-md border border-line bg-white p-5"><p className="eyebrow text-muted">Rider</p><p className="mt-1 font-semibold">{rider.firstName} {rider.lastName}</p><p className="text-muted">{rider.email} · {rider.phone}</p><p className="text-muted">Licence {rider.licenseState} {rider.licenseNumber}</p></div>
                <div className="rounded-md border border-line bg-white p-5"><p className="eyebrow text-muted">Trip</p><p className="mt-1 font-semibold">{fmtDay(start)} → {fmtDay(end)} · {days} days</p><p className="text-muted">{branch.name}</p><p className="text-muted">{insuranceOptions.find((i) => i.tier === insurance)?.name}</p></div>
              </div>
              <div className="mt-6 rounded-md border border-brass/50 bg-brass-soft/50 p-5 text-sm">
                <p className="font-bold">How the deposit works</p>
                <p className="mt-1 text-muted">Today you pay {formatPrice(quote.total)}. At pickup we place a {formatPrice(offer.deposit)} hold on your card (an authorisation, not a charge). It is released after the bike is returned undamaged and within the mileage limit.</p>
              </div>
              <div className="mt-6 rounded-md bg-asphalt p-5 text-white">
                <p className="eyebrow flex items-center gap-2 text-brass"><CreditCard className="h-4 w-4" /> Stripe · test mode placeholder</p>
                <p className="mt-2 text-sm text-white/70">No payment is taken in Phase 1. Real Stripe Checkout is wired up in Phase 3.</p>
                <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={pay}>Pay {formatPrice(quote.total)} with Stripe (test)</Button>
              </div>
            </section>
          )}

          <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
            {step > 0 ? <Button variant="outline" onClick={back}><ArrowLeft className="h-4 w-4" /> Back</Button> : <span />}
            {step < 3 && <Button onClick={next}>Continue <ArrowRight className="h-4 w-4" /></Button>}
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
          <div className="overflow-hidden rounded-md border border-line bg-white">
            <div className="relative aspect-[16/9]"><Media mediaKey={model.media} sizes="380px" /></div>
            <div className="p-5">
              <p className="eyebrow text-muted">{model.make}</p>
              <h3 className="text-lg font-bold">{model.model}</h3>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{branch.name}</p>
              {ready ? <div className="mt-4 border-t border-line pt-4"><p className="mb-2 text-sm font-semibold">{fmtDay(start)} → {fmtDay(end)}</p><PriceBreakdown quote={quote} /></div> : <p className="mt-4 text-sm text-muted">Choose dates to see pricing.</p>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
