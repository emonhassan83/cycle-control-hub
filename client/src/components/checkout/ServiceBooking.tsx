"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarCheck, Check, Clock } from "lucide-react";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn, formatDate, formatPrice, vehicleLabel } from "@/lib/utils";
import { selectVehicleSel } from "@/store";
import { useAppSelector } from "@/store/hooks";
import type { Branch, Make, ServiceOffering } from "@/types";
import { CheckboxField, emailRe, phoneOk, SelectField, TextAreaField, TextField } from "./Fields";

const SLOTS = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
const MOCK_TODAY = "2026-11-28";

/** Deterministic "taken" slots so the demo looks the same on every render. */
function taken(date: string, branchId: string, slot: string) {
  let h = 0;
  for (const c of `${date}|${branchId}|${slot}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 4 === 0;
}

/** Stable 3-digit demo reference derived from the booking details. */
const refFrom = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return String(100 + (h % 900));
};

const slotLabel = (s: string) => {
  const h = Number(s.slice(0, 2));
  return `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`;
};

interface Confirmation {
  ref: string;
  services: ServiceOffering[];
  branch: Branch;
  vehicle: string;
  date: string;
  slot: string;
  name: string;
  email: string;
}

type Errors = Record<string, string>;

export function ServiceBooking({ services, branches, makes, preselect }: { services: ServiceOffering[]; branches: Branch[]; makes: Make[]; preselect?: string }) {
  const selectedVehicle = useAppSelector(selectVehicleSel);
  const [picked, setPicked] = useState<string[]>(preselect ? [preselect] : []);
  const [branchId, setBranchId] = useState("");
  const [vehicleMode, setVehicleMode] = useState<"select" | "text">("select");
  const [vehicleText, setVehicleText] = useState("");
  const [mileage, setMileage] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [notes, setNotes] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<Confirmation | null>(null);

  const chosen = services.filter((s) => picked.includes(s.id));
  const totalFrom = chosen.reduce((n, s) => n + s.priceFrom, 0);
  const totalHours = chosen.reduce((n, s) => n + s.durationHours, 0);
  const vehicle = vehicleMode === "select" ? (selectedVehicle ? vehicleLabel(selectedVehicle) : "") : vehicleText.trim();

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: "" }));
  const toggle = (id: string) => {
    clear("services");
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const submit = () => {
    const e: Errors = {};
    if (picked.length === 0) e.services = "Choose at least one service.";
    if (!branchId) e.branch = "Choose a branch.";
    if (!vehicle) e.vehicle = vehicleMode === "select" ? "Select your bike, or enter it manually." : "Tell us which bike you ride.";
    if (mileage && (!/^\d+$/.test(mileage) || Number(mileage) > 400000)) e.mileage = "Enter mileage as a whole number.";
    if (!date) e.date = "Pick a preferred date.";
    else if (date < MOCK_TODAY) e.date = "Pick a date in the future.";
    if (date && !slot) e.slot = "Choose a time slot.";
    if (!name.trim()) e.name = "Enter your name.";
    if (!emailRe.test(email.trim())) e.email = "Enter a valid email address.";
    if (!phoneOk(phone)) e.phone = "Enter a phone number with at least 10 digits.";
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      document.getElementById(`sb-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setDone({
      ref: `CH-W-${refFrom(`${name}${email}${date}${slot}`)}`,
      services: chosen,
      branch: branches.find((b) => b.id === branchId)!,
      vehicle,
      date,
      slot,
      name: name.trim(),
      email: email.trim(),
    });
  };

  if (done) {
    return (
      <div className="mx-auto max-w-2xl rounded-md border border-line bg-white p-8" role="status">
        <CalendarCheck className="h-10 w-10 text-trail" aria-hidden="true" />
        <h2 className="display mt-3 text-4xl">Service request received</h2>
        <p className="mt-1 text-muted">Reference</p>
        <p className="tabular text-3xl font-bold">{done.ref}</p>
        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-6 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">When</dt><dd className="mt-1">{formatDate(done.date)} at {slotLabel(done.slot)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Where</dt><dd className="mt-1">{done.branch.name}<br />{done.branch.address}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Bike</dt><dd className="mt-1">{done.vehicle}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Services</dt><dd className="mt-1">{done.services.map((s) => s.name).join(", ")}</dd></div>
        </dl>
        <p className="mt-6 text-sm text-muted">
          We&apos;ll email a confirmation to {done.email} and a mechanic will confirm the final quote after inspection. This is a Phase 1 demo; nothing was submitted.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/account/garage">Open My Garage</ButtonLink>
          <Button variant="outline" onClick={() => setDone(null)}>Book another</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px] lg:items-start">
      <div className="space-y-10">
        <fieldset id="sb-services">
          <legend className="display text-3xl">1. Choose services</legend>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <li key={s.id}>
                  <label
                    className={cn(
                      "flex h-full cursor-pointer gap-3 rounded-md border p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brass",
                      on ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink/40",
                    )}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(s.id)} className="mt-1 h-4 w-4 accent-[#16181c]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 font-semibold">
                        {s.name}<span className="tabular text-sm text-brass-strong">from {formatPrice(s.priceFrom)}</span>
                      </span>
                      <span className="mt-1 block text-sm text-muted">{s.description}</span>
                      <span className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" /> ~{s.durationHours} h</span>
                        {s.interval && <span>{s.interval}</span>}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {errors.services && <p role="alert" className="mt-2 text-xs font-medium text-signal">{errors.services}</p>}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display text-3xl">2. Branch and bike</legend>
          <div id="sb-branch">
            <SelectField label="Branch" value={branchId} onChange={(e) => { setBranchId(e.target.value); clear("branch"); setSlot(""); }} error={errors.branch}>
              <option value="">Choose a branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name} — {b.city}, {b.state}</option>)}
            </SelectField>
          </div>
          <div id="sb-vehicle">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.08em]">Your motorcycle</span>
              <button type="button" className="text-xs font-semibold text-brass-strong underline" onClick={() => { setVehicleMode(vehicleMode === "select" ? "text" : "select"); clear("vehicle"); }}>
                {vehicleMode === "select" ? "Enter it manually" : "Pick from list"}
              </button>
            </div>
            {vehicleMode === "select" ? (
              <VehicleSelector makes={makes} navigate={false} submitLabel="Use this bike" />
            ) : (
              <TextField label="Make, model and year" value={vehicleText} onChange={(e) => { setVehicleText(e.target.value); clear("vehicle"); }} placeholder="e.g. 2019 Triumph Bonneville T120" />
            )}
            {vehicleMode === "select" && selectedVehicle && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-trail"><Check className="h-4 w-4" aria-hidden="true" /> Booking for {vehicleLabel(selectedVehicle)}</p>
            )}
            {errors.vehicle && <p role="alert" className="mt-2 text-xs font-medium text-signal">{errors.vehicle}</p>}
          </div>
          <div id="sb-mileage">
            <TextField label="Current mileage (optional)" inputMode="numeric" value={mileage} onChange={(e) => { setMileage(e.target.value); clear("mileage"); }} error={errors.mileage} className="sm:max-w-xs" />
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display text-3xl">3. Date and time</legend>
          <div id="sb-date">
            <TextField label="Preferred date" type="date" min={MOCK_TODAY} value={date} onChange={(e) => { setDate(e.target.value); setSlot(""); clear("date"); }} error={errors.date} className="sm:max-w-xs" />
          </div>
          <div id="sb-slot">
            <p id="slot-label" className="mb-2 text-xs font-semibold uppercase tracking-[0.08em]">Time slot</p>
            {!date || !branchId ? (
              <p className="text-sm text-muted">Choose a branch and date to see available times.</p>
            ) : (
              <div role="radiogroup" aria-labelledby="slot-label" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {SLOTS.map((s) => {
                  const off = taken(date, branchId, s);
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={slot === s}
                      disabled={off}
                      onClick={() => { setSlot(s); clear("slot"); }}
                      className={cn(
                        "h-11 rounded-sm border text-sm font-semibold transition-colors",
                        slot === s ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
                        off && "cursor-not-allowed bg-bone text-muted line-through opacity-60 hover:border-line",
                      )}
                    >
                      {slotLabel(s)}
                      {off && <span className="sr-only"> (taken)</span>}
                    </button>
                  );
                })}
              </div>
            )}
            {errors.slot && <p role="alert" className="mt-2 text-xs font-medium text-signal">{errors.slot}</p>}
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display text-3xl">4. Your details</legend>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div id="sb-name"><TextField label="Full name" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); clear("name"); }} error={errors.name} /></div>
            <div id="sb-email"><TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); clear("email"); }} error={errors.email} /></div>
            <div id="sb-phone"><TextField label="Phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); clear("phone"); }} error={errors.phone} /></div>
          </div>
          <TextAreaField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Noises, warning lights, anything we should know." />
          <CheckboxField label="Email me maintenance reminders for this bike" defaultChecked />
        </fieldset>
      </div>

      <aside aria-label="Booking summary" className="rounded-md border border-line bg-white p-6 lg:sticky lg:top-28">
        <h2 className="display text-3xl">Summary</h2>
        {chosen.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No services selected yet.</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {chosen.map((s) => (
              <li key={s.id} className="flex justify-between gap-3"><span>{s.name}</span><span className="tabular text-muted">from {formatPrice(s.priceFrom)}</span></li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <p className="flex justify-between"><span className="text-muted">Estimated from</span><span className="tabular text-lg font-bold">{formatPrice(totalFrom)}</span></p>
          <p className="mt-1 flex justify-between"><span className="text-muted">Shop time</span><span className="tabular">~{totalHours} h</span></p>
        </div>
        <p className="mt-3 text-xs text-muted">Final quote after inspection. Pay in branch; nothing is charged today.</p>
        <Button size="lg" onClick={submit} className="mt-5 w-full">Request booking</Button>
        <p className="mt-3 text-center text-xs text-muted">
          Want reminders? <Link href="/account/garage" className="underline">Save your bike to My Garage</Link>.
        </p>
      </aside>
    </div>
  );
}
