"use client";

import Link from "next/link";
import { useState } from "react";
import { Checkbox, Input, InputNumber, Radio, Slider, Steps } from "antd";
import { Camera, CheckCircle2, Plus, X } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button, buttonClass } from "@/components/ui/Button";
import { checkoutBooking, returnBooking, type Settlement } from "@/lib/actions/staff";
import { cn, formatDate, formatPrice } from "@/lib/utils";

export interface HandoverBooking {
  id: string;
  reference: string;
  customerName: string;
  bike: string;
  deposit: number;
  depositStatus: string;
  licenseVerified: boolean;
  days: number;
  /** Included miles for the whole rental and the per-mile overage rate (dollars). */
  mileageLimit: number;
  overagePerMile: number;
  agreementAcceptedAt: string | null;
}

const INSPECTION_ITEMS = ["Tyres", "Brakes", "Lights", "Bodywork"] as const;

type StepId = "id" | "inspection" | "photos" | "deposit" | "done";
type CheckState = { ok: boolean | null; note: string };

const titles: Record<StepId, string> = {
  id: "ID & licence",
  inspection: "Inspection",
  photos: "Photos",
  deposit: "Deposit",
  done: "Complete",
};

export function HandoverFlow({
  mode: initialMode,
  booking,
  licenceOnFile,
  startOdometer,
}: {
  mode: "pickup" | "return";
  booking: HandoverBooking;
  licenceOnFile: string;
  /** Pickup: the unit's current mileage. Return: the odometer recorded at handover. */
  startOdometer: number;
}) {
  // Completing a handover refreshes the page (the booking is now checked out); keep this flow in
  // the mode it started with so the completion summary stays on screen.
  const [mode] = useState(initialMode);
  const stepIds: StepId[] = mode === "pickup" ? ["id", "inspection", "photos", "deposit", "done"] : ["inspection", "photos", "deposit", "done"];
  const [step, setStep] = useState(0);
  const current = stepIds[step];

  const [idChecked, setIdChecked] = useState(false);
  const [licenceInput, setLicenceInput] = useState("");
  const [checks, setChecks] = useState<Record<string, CheckState>>(() => Object.fromEntries(INSPECTION_ITEMS.map((k) => [k, { ok: null, note: "" }])));
  const [fuel, setFuel] = useState(mode === "pickup" ? 100 : 60);
  const [odometer, setOdometer] = useState<number | null>(mode === "pickup" ? startOdometer : null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState("");
  const [damageCharge, setDamageCharge] = useState<number | null>(null);
  const [damageNotes, setDamageNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [finished, setFinished] = useState(false);

  const driven = odometer !== null ? odometer - startOdometer : 0;
  const extraMiles = mode === "return" ? Math.max(0, driven - booking.mileageLimit) : 0;
  const extraCharge = Math.round(extraMiles * booking.overagePerMile * 100) / 100;
  const damaged = Object.values(checks).some((c) => c.ok === false);
  const licenceMatches = licenceOnFile
    ? licenceInput.trim().toUpperCase() === licenceOnFile.toUpperCase()
    : licenceInput.trim().length > 0;

  const issues = (id: StepId): string[] => {
    const out: string[] = [];
    if (id === "id") {
      if (!idChecked) out.push("Confirm you have checked the customer's photo ID.");
      if (!licenceMatches) out.push(licenceOnFile ? "Licence number must match the number on file (enter it from the card)." : "Enter the licence number from the card.");
    }
    if (id === "inspection") {
      Object.entries(checks).forEach(([k, c]) => {
        if (c.ok === null) out.push(`Mark ${k.toLowerCase()} as OK or damaged.`);
        else if (c.ok === false && !c.note.trim()) out.push(`Describe the damage for ${k.toLowerCase()}.`);
      });
      if (odometer === null) out.push("Enter the odometer reading.");
      else if (mode === "return" && odometer < startOdometer) out.push(`Odometer cannot be below the pickup reading (${startOdometer.toLocaleString()} mi).`);
    }
    return out;
  };

  const currentIssues = issues(current);
  const isLast = stepIds[step + 1] === "done";

  const checklist = () =>
    INSPECTION_ITEMS.map((k) => ({
      label: k,
      result: checks[k].ok ? ("pass" as const) : ("fail" as const),
      ...(checks[k].note.trim() ? { note: checks[k].note.trim() } : {}),
    }));

  const submit = async () => {
    setSaving(true);
    setError("");
    if (mode === "pickup") {
      const res = await checkoutBooking({ bookingId: booking.id, licenceNumber: licenceInput.trim(), odometer: odometer ?? 0, fuelPercent: fuel, checklist: checklist(), photos, notes });
      setSaving(false);
      if (!res.ok) return setError(res.status === 402 ? `Deposit hold failed: ${res.error}. Ask the customer for another card or try again.` : res.error);
    } else {
      const damageNote = [damageNotes.trim(), ...INSPECTION_ITEMS.filter((k) => checks[k].ok === false).map((k) => `${k}: ${checks[k].note.trim()}`)].filter(Boolean).join("; ");
      const res = await returnBooking({ bookingId: booking.id, odometer: odometer ?? 0, fuelPercent: fuel, checklist: checklist(), photos, damageNotes: damageNote, damageCharge: damageCharge ?? 0 });
      setSaving(false);
      if (!res.ok) return setError(res.error);
      setSettlement(res.data);
    }
    setFinished(true);
    setStep(stepIds.length - 1);
  };

  const next = () => {
    if (currentIssues.length || saving) return;
    if (isLast) return void submit();
    setStep((s) => s + 1);
  };

  const setCheck = (k: string, patch: Partial<CheckState>) => setChecks((c) => ({ ...c, [k]: { ...c[k], ...patch } }));
  const addPhoto = () => {
    const u = photoUrl.trim();
    if (!/^https?:\/\//i.test(u)) return setError("Enter a full photo URL starting with http:// or https://.");
    setError("");
    setPhotos((p) => [...p, u].slice(0, 8));
    setPhotoUrl("");
  };

  if (current === "done" && finished) {
    const rows: [string, string][] = [
      ["Odometer", `${(odometer ?? 0).toLocaleString()} mi`],
      ["Fuel level", `${fuel}%`],
      ["Inspection", damaged ? "Damage recorded" : "No damage"],
      ["Photos", `${photos.length} attached`],
    ];
    if (mode === "pickup") {
      rows.push(["Licence", `${licenceInput.trim().toUpperCase()} verified`], ["Deposit", `${formatPrice(booking.deposit)} hold in place`]);
    } else if (settlement) {
      rows.push(
        ["Miles driven", `${driven.toLocaleString()} mi (included ${booking.mileageLimit.toLocaleString()})`],
        ["Extra miles", `${settlement.extraMiles} mi · ${formatPrice(settlement.overageCharge, { cents: true })}`],
        ["Damage charge", formatPrice(damageCharge ?? 0, { cents: true })],
        ["Total owed", formatPrice(settlement.owed, { cents: true })],
        ["Deposit", settlement.captured > 0 ? `Captured ${formatPrice(settlement.captured, { cents: true })}, rest released (${settlement.depositStatus})` : `Released (${settlement.depositStatus})`],
      );
      if (settlement.owed > settlement.captured) rows.push(["Not collected", formatPrice(settlement.owed - settlement.captured, { cents: true })]);
    }
    return (
      <Panel>
        <div className="flex flex-col items-center py-6 text-center">
          <CheckCircle2 className="h-12 w-12 text-trail" aria-hidden="true" />
          <h2 className="display mt-3 text-2xl">{mode === "pickup" ? "Handover complete" : "Return complete"}</h2>
          <p className="mt-1 text-sm text-muted">{booking.reference} · {booking.customerName} · {booking.bike}</p>
        </div>
        <dl className="mx-auto max-w-lg divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/staff/handover" className={buttonClass({ variant: "brass", size: "lg" })}>Back to queue</Link>
          <Link href={`/staff/bookings/${booking.reference}`} className={buttonClass({ variant: "outline", size: "lg" })}>View booking</Link>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden sm:block">
        <Steps current={step} size="small" items={stepIds.filter((s) => s !== "done").map((s) => ({ title: titles[s] }))} />
      </div>
      <div className="sm:hidden">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step {step + 1} of {stepIds.length - 1}</p>
        <div className="mt-1 h-1.5 rounded-full bg-line" aria-hidden="true">
          <div className="h-full rounded-full bg-brass" style={{ width: `${((step + 1) / (stepIds.length - 1)) * 100}%` }} />
        </div>
      </div>

      <Panel title={titles[current]}>
        {current === "id" && (
          <div className="space-y-5">
            <Checkbox checked={idChecked} onChange={(e) => setIdChecked(e.target.checked)} className="[&_.ant-checkbox-inner]:h-6 [&_.ant-checkbox-inner]:w-6">
              <span className="text-base">I have checked the customer&apos;s photo ID and it matches {booking.customerName}.</span>
            </Checkbox>
            <div>
              <label htmlFor="licence-no" className="mb-1 block text-sm font-semibold">Licence number from the card</label>
              <Input id="licence-no" size="large" className="h-12 max-w-sm" value={licenceInput} onChange={(e) => setLicenceInput(e.target.value)} placeholder="e.g. CO-M-4471920" autoComplete="off" />
              <p className="mt-2 flex items-center gap-2 text-xs text-muted">
                {licenceOnFile ? "A licence number is on file for this customer." : "No licence on file. The number you enter will be saved to the customer."}
                {licenceInput && licenceOnFile && <StatusTag status={licenceMatches ? "approved" : "failed"} label={licenceMatches ? "Matches" : "No match"} />}
              </p>
              <p className="mt-1 text-xs text-muted">
                {booking.agreementAcceptedAt ? `Rental agreement accepted online on ${formatDate(booking.agreementAcceptedAt)}.` : "Rental agreement not recorded."}
              </p>
            </div>
          </div>
        )}

        {current === "inspection" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {INSPECTION_ITEMS.map((k) => (
                <div key={k} className="rounded-md border border-line p-3">
                  <p className="mb-2 text-sm font-semibold">{k}</p>
                  <Radio.Group
                    value={checks[k].ok === null ? undefined : checks[k].ok ? "ok" : "damage"}
                    onChange={(e) => setCheck(k, { ok: e.target.value === "ok" })}
                    optionType="button"
                    buttonStyle="solid"
                    size="large"
                    options={[{ label: "OK", value: "ok" }, { label: "Damage", value: "damage" }]}
                  />
                  {checks[k].ok === false && (
                    <Input.TextArea className="mt-3" rows={2} placeholder={`Describe the ${k.toLowerCase()} damage`} value={checks[k].note} onChange={(e) => setCheck(k, { note: e.target.value })} />
                  )}
                </div>
              ))}
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">Fuel level: {fuel}%</p>
              <Slider min={0} max={100} step={5} value={fuel} onChange={setFuel} marks={{ 0: "E", 50: "1/2", 100: "F" }} />
            </div>
            <div>
              <label htmlFor="odometer" className="mb-1 block text-sm font-semibold">Odometer (miles)</label>
              <InputNumber id="odometer" size="large" className="!h-12 !w-full max-w-xs" min={0} value={odometer} onChange={setOdometer} controls={false} inputMode="numeric" />
              {mode === "return" && (
                <div className="mt-3 rounded-md bg-bone p-3 text-sm">
                  <p>Pickup reading: <strong>{startOdometer.toLocaleString()} mi</strong> · Included: {booking.mileageLimit.toLocaleString()} mi ({booking.days} days)</p>
                  {odometer !== null && odometer >= startOdometer && (
                    <p className="mt-1">
                      Driven {driven.toLocaleString()} mi · Extra miles {extraMiles} ·{" "}
                      <strong className={extraCharge > 0 ? "text-signal" : "text-trail"}>{formatPrice(extraCharge, { cents: true })}</strong> at {formatPrice(booking.overagePerMile, { cents: true })}/mi
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {current === "photos" && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm text-muted"><Camera className="h-4 w-4" aria-hidden="true" /> Photograph all four sides, the dash and any damage. Paste image links (direct upload arrives with media storage).</p>
            <div className="flex max-w-xl gap-2">
              <Input size="large" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} onPressEnter={addPhoto} placeholder="https://…" aria-label="Photo URL" />
              <Button variant="ink" size="md" className="h-10" onClick={addPhoto}><Plus className="h-4 w-4" aria-hidden="true" /> Add</Button>
            </div>
            {photos.length > 0 && (
              <ul className="divide-y divide-line rounded-md border border-line">
                {photos.map((u, i) => (
                  <li key={`${u}-${i}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{u}</span>
                    <button type="button" aria-label="Remove photo" className="text-muted hover:text-signal" onClick={() => setPhotos((l) => l.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <Input.TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Notes" />
          </div>
        )}

        {current === "deposit" && mode === "pickup" && (
          <div className="space-y-3">
            <p className="text-sm">Deposit: <strong>{formatPrice(booking.deposit)}</strong> <StatusTag status={booking.depositStatus === "held" ? "held" : "pending"} label={booking.depositStatus === "held" ? "Hold in place" : "No hold yet"} /></p>
            <p className="text-sm text-muted">
              {booking.depositStatus === "held" ? "The hold is already in place. Completing the handover releases the keys." : "Completing the handover places the deposit hold on the customer's card. If the card is declined you will see the error here."}
            </p>
          </div>
        )}

        {current === "deposit" && mode === "return" && (
          <div className="space-y-4">
            <p className="text-sm">Deposit held: <strong>{formatPrice(booking.deposit)}</strong> <StatusTag status={booking.depositStatus} /></p>
            <p className="text-sm text-muted">Extra-mile charges are calculated and taken from the deposit automatically. Add a damage charge if the inspection found damage.</p>
            {(extraCharge > 0 || damaged) && (
              <p className="rounded-md bg-caution-soft p-3 text-sm text-[#8a520f]">
                {extraCharge > 0 && `Extra miles charge ${formatPrice(extraCharge, { cents: true })}. `}
                {damaged && "Damage was recorded at inspection. "}
              </p>
            )}
            <div className="grid gap-3 sm:max-w-md">
              <InputNumber size="large" className="!h-12 !w-full" min={0} prefix="$" value={damageCharge} onChange={setDamageCharge} placeholder="Damage charge (optional)" aria-label="Damage charge" />
              <Input.TextArea rows={2} value={damageNotes} onChange={(e) => setDamageNotes(e.target.value)} placeholder="Damage notes (optional)" aria-label="Damage notes" />
            </div>
          </div>
        )}

        {currentIssues.length > 0 && (
          <ul className="mt-5 space-y-1 text-xs text-muted" aria-live="polite">
            {currentIssues.map((i) => <li key={i}>• {i}</li>)}
          </ul>
        )}
        {error && <p role="alert" className="mt-4 rounded-md bg-signal-soft p-3 text-sm text-signal">{error}</p>}
      </Panel>

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-line bg-paper/95 p-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button variant="outline" size="lg" className={cn("flex-1 sm:flex-none", step === 0 && "invisible")} onClick={() => { setError(""); setStep((s) => Math.max(0, s - 1)); }}>
          Back
        </Button>
        <Button variant="brass" size="lg" className="flex-1 sm:flex-none" disabled={currentIssues.length > 0 || saving} onClick={next}>
          {saving ? "Saving…" : isLast ? (mode === "pickup" ? "Complete handover" : "Complete return") : "Continue"}
        </Button>
      </div>
    </div>
  );
}
