"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarCheck, Clock } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { createServiceBooking } from "@/lib/actions/account";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { Branch, ServiceOffering } from "@/types";
import { SelectField, TextAreaField, TextField } from "./Fields";

type Offering = ServiceOffering & { branchIds: string[] };
export interface GarageOption {
  id: string;
  label: string;
  mileage: number;
}

export function ServiceBooking({
  services,
  branches,
  garage,
  signedIn,
  preselect,
  today,
}: {
  services: Offering[];
  branches: Branch[];
  garage: GarageOption[];
  signedIn: boolean;
  preselect?: string;
  today: string;
}) {
  const [branchId, setBranchId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [vehicleId, setVehicleId] = useState(garage[0]?.id ?? "");
  const [vehicleText, setVehicleText] = useState("");
  const [mileage, setMileage] = useState("");
  const [date, setDate] = useState("");
  const [complaint, setComplaint] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ number: string; branch: Branch; date: string } | null>(null);
  const [pending, start] = useTransition();

  const offered = services.filter((s) => branchId && s.branchIds.includes(branchId));
  const chosen = offered.filter((s) => picked.includes(s.id));
  const totalFrom = chosen.reduce((n, s) => n + s.priceFrom, 0);
  const totalHours = chosen.reduce((n, s) => n + s.durationHours, 0);
  const manual = vehicleId === "" || garage.length === 0;
  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: "" }));

  const pickBranch = (id: string) => {
    setBranchId(id);
    clear("branch");
    // Pre-tick the linked service (matched by name) once a branch is known.
    const match = preselect ? services.find((s) => s.name === preselect && s.branchIds.includes(id)) : undefined;
    setPicked(match ? [match.id] : []);
  };
  const toggle = (id: string) => {
    clear("services");
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (!branchId) e.branch = "Choose a branch.";
    if (chosen.length === 0) e.services = "Choose at least one service.";
    if (manual && !vehicleText.trim()) e.vehicle = "Tell us which bike you ride.";
    if (mileage && (!/^\d+$/.test(mileage) || Number(mileage) > 400000)) e.mileage = "Enter mileage as a whole number.";
    if (!date) e.date = "Pick a preferred date.";
    else if (date < today) e.date = "Pick a date in the future.";
    if (complaint.trim().length < 3) e.complaint = "Describe what you need done.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setError("");
    start(async () => {
      const r = await createServiceBooking({
        branchId,
        serviceIds: chosen.map((s) => s.id),
        ...(manual ? { vehicle: vehicleText.trim() } : { garageVehicleId: vehicleId }),
        mileage: mileage ? Number(mileage) : undefined,
        preferredDate: date,
        complaint: complaint.trim(),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setDone({ number: r.data.number, branch: branches.find((b) => b.id === branchId)!, date });
    });
  };

  if (done)
    return (
      <div className="mx-auto max-w-2xl rounded-md border border-line bg-white p-8" role="status">
        <CalendarCheck className="h-10 w-10 text-trail" aria-hidden="true" />
        <h2 className="display mt-3 text-4xl">Service request received</h2>
        <p className="mt-1 text-muted">Reference</p>
        <p className="tabular text-3xl font-bold">{done.number}</p>
        <p className="mt-4 text-sm text-muted">
          Requested for {formatDate(done.date)} at {done.branch.name}. A mechanic confirms the final quote after inspection; you can follow and pay for the job from your account.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/account/service">My service jobs</ButtonLink>
          <Button variant="outline" onClick={() => setDone(null)}>
            Book another
          </Button>
        </div>
      </div>
    );

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px] lg:items-start">
      <div className="space-y-10">
        <fieldset className="space-y-5">
          <legend className="display text-3xl">1. Choose a branch</legend>
          <SelectField label="Branch" value={branchId} onChange={(e) => pickBranch(e.target.value)} error={errors.branch}>
            <option value="">Choose a branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} — {b.city}, {b.state}
              </option>
            ))}
          </SelectField>
        </fieldset>

        <fieldset>
          <legend className="display text-3xl">2. Choose services</legend>
          {!branchId ? (
            <p className="mt-3 text-sm text-muted">Pick a branch to see the services it offers.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {offered.map((s) => {
                const on = picked.includes(s.id);
                return (
                  <li key={s.id}>
                    <label className={cn("flex h-full cursor-pointer gap-3 rounded-md border p-4 transition-colors", on ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink/40")}>
                      <input type="checkbox" checked={on} onChange={() => toggle(s.id)} className="mt-1 h-4 w-4 accent-[#16181c]" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2 font-semibold">
                          {s.name}
                          <span className="tabular text-sm text-brass-strong">from {formatPrice(s.priceFrom)}</span>
                        </span>
                        <span className="mt-1 block text-sm text-muted">{s.description}</span>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                          <Clock className="h-3 w-3" aria-hidden="true" /> ~{s.durationHours} h
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {errors.services && (
            <p role="alert" className="mt-2 text-xs font-medium text-signal">
              {errors.services}
            </p>
          )}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display text-3xl">3. Your motorcycle</legend>
          {garage.length > 0 && (
            <SelectField label="From My Garage" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              {garage.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
              <option value="">Another bike (enter below)</option>
            </SelectField>
          )}
          {manual && <TextField label="Make, model and year" value={vehicleText} onChange={(e) => { setVehicleText(e.target.value); clear("vehicle"); }} error={errors.vehicle} placeholder="e.g. 2019 Triumph Bonneville T120" />}
          <TextField label="Current mileage (optional)" inputMode="numeric" value={mileage} onChange={(e) => { setMileage(e.target.value); clear("mileage"); }} error={errors.mileage} className="sm:max-w-xs" />
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display text-3xl">4. Date and details</legend>
          <TextField label="Preferred date" type="date" min={today} value={date} onChange={(e) => { setDate(e.target.value); clear("date"); }} error={errors.date} className="sm:max-w-xs" />
          <TextAreaField label="What needs doing?" value={complaint} onChange={(e) => { setComplaint(e.target.value); clear("complaint"); }} error={errors.complaint} placeholder="Noises, warning lights, anything we should know." />
        </fieldset>
      </div>

      <aside aria-label="Booking summary" className="rounded-md border border-line bg-white p-6 lg:sticky lg:top-28">
        <h2 className="display text-3xl">Summary</h2>
        {chosen.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No services selected yet.</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {chosen.map((s) => (
              <li key={s.id} className="flex justify-between gap-3">
                <span>{s.name}</span>
                <span className="tabular text-muted">from {formatPrice(s.priceFrom)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <p className="flex justify-between">
            <span className="text-muted">Estimated from</span>
            <span className="tabular text-lg font-bold">{formatPrice(totalFrom)}</span>
          </p>
          <p className="mt-1 flex justify-between">
            <span className="text-muted">Shop time</span>
            <span className="tabular">~{totalHours} h</span>
          </p>
        </div>
        <p className="mt-3 text-xs text-muted">Final quote after inspection. Nothing is charged today.</p>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-signal">
            {error}
          </p>
        )}
        {signedIn ? (
          <Button size="lg" onClick={submit} disabled={pending} className="mt-5 w-full">
            {pending ? "Sending…" : "Request booking"}
          </Button>
        ) : (
          <ButtonLink href="/login?next=/service" size="lg" className="mt-5 w-full">
            Sign in to book
          </ButtonLink>
        )}
        <p className="mt-3 text-center text-xs text-muted">
          Want reminders? <Link href="/account/garage" className="underline">Save your bike to My Garage</Link>.
        </p>
      </aside>
    </div>
  );
}
