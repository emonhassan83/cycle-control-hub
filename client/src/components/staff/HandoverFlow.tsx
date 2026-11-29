"use client";

import Link from "next/link";
import { useState } from "react";
import { Checkbox, Input, InputNumber, Radio, Slider, Steps, Upload, type UploadFile } from "antd";
import { Camera, Check, CheckCircle2 } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn, formatPrice } from "@/lib/utils";

export interface HandoverBooking {
  reference: string;
  customerName: string;
  bike: string;
  deposit: number;
  depositStatus: string;
  licenseVerified: boolean;
  days: number;
}

const MILES_PER_DAY = 250;
const OVERAGE_RATE = 0.35;
const INSPECTION_ITEMS = ["Tyres", "Brakes", "Lights", "Bodywork"] as const;

type StepId = "id" | "inspection" | "photos" | "agreement" | "deposit" | "done";
type CheckState = { ok: boolean | null; note: string };

const titles: Record<StepId, string> = {
  id: "ID & licence",
  inspection: "Inspection",
  photos: "Photos",
  agreement: "Agreement",
  deposit: "Deposit",
  done: "Complete",
};

export function HandoverFlow({
  mode,
  booking,
  licenceOnFile,
  pickupOdometer,
}: {
  mode: "pickup" | "return";
  booking: HandoverBooking;
  licenceOnFile: string;
  pickupOdometer: number;
}) {
  const stepIds: StepId[] = mode === "pickup" ? ["id", "inspection", "photos", "agreement", "deposit", "done"] : ["inspection", "photos", "deposit", "done"];
  const [step, setStep] = useState(0);
  const current = stepIds[step];

  const [idChecked, setIdChecked] = useState(false);
  const [licenceInput, setLicenceInput] = useState("");
  const [checks, setChecks] = useState<Record<string, CheckState>>(() => Object.fromEntries(INSPECTION_ITEMS.map((k) => [k, { ok: null, note: "" }])));
  const [fuel, setFuel] = useState(mode === "pickup" ? 100 : 60);
  const [odometer, setOdometer] = useState<number | null>(mode === "pickup" ? pickupOdometer : null);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [signName, setSignName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const [holdPlaced, setHoldPlaced] = useState(booking.depositStatus === "held");
  const [decision, setDecision] = useState<"release" | "capture">("release");
  const [captureAmount, setCaptureAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [finished, setFinished] = useState(false);

  const driven = odometer !== null ? odometer - pickupOdometer : 0;
  const allowance = MILES_PER_DAY * booking.days;
  const extraMiles = mode === "return" ? Math.max(0, driven - allowance) : 0;
  const extraCharge = Math.round(extraMiles * OVERAGE_RATE * 100) / 100;
  const damaged = Object.values(checks).some((c) => c.ok === false);
  const licenceMatches = licenceInput.trim().toUpperCase() === licenceOnFile.toUpperCase() && licenceOnFile !== "";

  const issues = (id: StepId): string[] => {
    const out: string[] = [];
    if (id === "id") {
      if (!idChecked) out.push("Confirm you have checked the customer's photo ID.");
      if (!licenceMatches) out.push(`Licence number must match the number on file${licenceInput ? "" : " (enter it from the card)"}.`);
    }
    if (id === "inspection") {
      Object.entries(checks).forEach(([k, c]) => {
        if (c.ok === null) out.push(`Mark ${k.toLowerCase()} as OK or damaged.`);
        else if (c.ok === false && !c.note.trim()) out.push(`Describe the damage for ${k.toLowerCase()}.`);
      });
      if (odometer === null) out.push("Enter the odometer reading.");
      else if (mode === "return" && odometer < pickupOdometer) out.push(`Odometer cannot be below the pickup reading (${pickupOdometer.toLocaleString()} mi).`);
    }
    if (id === "photos" && files.length === 0) out.push("Add at least one photo of the motorcycle.");
    if (id === "agreement") {
      if (signName.trim().toLowerCase() !== booking.customerName.toLowerCase()) out.push(`Type the full name: ${booking.customerName}.`);
      if (!agreed) out.push("The customer must accept the rental agreement.");
    }
    if (id === "deposit") {
      if (mode === "pickup" && !holdPlaced) out.push("Place the deposit hold before releasing the keys.");
      if (mode === "return" && decision === "capture") {
        if (!captureAmount || captureAmount <= 0) out.push("Enter the amount to capture.");
        else if (captureAmount > booking.deposit) out.push(`Capture cannot exceed the deposit (${formatPrice(booking.deposit)}).`);
        if (!reason.trim()) out.push("A reason is required to capture part of the deposit.");
      }
    }
    return out;
  };

  const currentIssues = issues(current);
  const isLast = stepIds[step + 1] === "done";

  const next = () => {
    if (currentIssues.length) return;
    if (current === "agreement" && !signedAt) setSignedAt(new Date().toLocaleString("en-US"));
    if (isLast) setFinished(true);
    setStep((s) => s + 1);
  };

  const setCheck = (k: string, patch: Partial<CheckState>) => setChecks((c) => ({ ...c, [k]: { ...c[k], ...patch } }));

  if (current === "done" && finished) {
    const captured = mode === "return" && decision === "capture" ? captureAmount ?? 0 : 0;
    return (
      <Panel>
        <div className="flex flex-col items-center py-6 text-center">
          <CheckCircle2 className="h-12 w-12 text-trail" aria-hidden="true" />
          <h2 className="display mt-3 text-2xl">{mode === "pickup" ? "Handover complete" : "Return complete"}</h2>
          <p className="mt-1 text-sm text-muted">{booking.reference} · {booking.customerName} · {booking.bike}</p>
        </div>
        <dl className="mx-auto max-w-lg divide-y divide-line text-sm">
          {[
            ["Odometer", `${(odometer ?? 0).toLocaleString()} mi`],
            ["Fuel level", `${fuel}%`],
            ["Inspection", damaged ? "Damage recorded" : "No damage"],
            ["Photos", `${files.length} uploaded`],
            ...(mode === "pickup"
              ? [["Agreement", `Signed by ${signName.trim()} on ${signedAt}`], ["Licence", `${licenceInput.trim().toUpperCase()} verified`], ["Deposit", `${formatPrice(booking.deposit)} hold in place`]]
              : [
                  ["Miles driven", `${driven.toLocaleString()} mi (allowance ${allowance.toLocaleString()})`],
                  ["Extra mile charge", `${extraMiles} mi × ${formatPrice(OVERAGE_RATE, { cents: true })} = ${formatPrice(extraCharge, { cents: true })}`],
                  ["Deposit", captured > 0 ? `Captured ${formatPrice(captured, { cents: true })}, ${formatPrice(booking.deposit - captured, { cents: true })} released` : `${formatPrice(booking.deposit)} released`],
                ]),
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-center text-xs text-muted">Phase 1 demo: nothing is saved to a server.</p>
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
              <Input id="licence-no" size="large" className="h-12 max-w-sm" value={licenceInput} onChange={(e) => setLicenceInput(e.target.value)} placeholder="e.g. D-4471-9902" autoComplete="off" />
              <p className="mt-2 flex items-center gap-2 text-xs text-muted">
                {licenceOnFile ? "A licence number is on file for this customer." : "No licence on file. Ask the customer to update their profile."}
                {licenceInput && <StatusTag status={licenceMatches ? "approved" : "failed"} label={licenceMatches ? "Matches" : "No match"} />}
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
                  <p>Pickup reading: <strong>{pickupOdometer.toLocaleString()} mi</strong> · Allowance: {allowance.toLocaleString()} mi ({MILES_PER_DAY}/day × {booking.days})</p>
                  {odometer !== null && odometer >= pickupOdometer && (
                    <p className="mt-1">
                      Driven {driven.toLocaleString()} mi · Extra miles {extraMiles} ·{" "}
                      <strong className={extraCharge > 0 ? "text-signal" : "text-trail"}>{formatPrice(extraCharge, { cents: true })}</strong> at {formatPrice(OVERAGE_RATE, { cents: true })}/mi
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {current === "photos" && (
          <div>
            <p className="mb-3 flex items-center gap-2 text-sm text-muted"><Camera className="h-4 w-4" aria-hidden="true" /> Photograph all four sides, the dash and any damage.</p>
            <Upload listType="picture-card" multiple accept="image/*" fileList={files} beforeUpload={() => false} onChange={({ fileList }) => setFiles(fileList)}>
              {files.length < 8 && <span className="text-sm">+ Add photo</span>}
            </Upload>
          </div>
        )}

        {current === "agreement" && (
          <div className="space-y-4">
            <div className="max-h-40 overflow-y-auto rounded-md border border-line bg-paper p-3 text-xs leading-relaxed text-muted">
              Rental agreement (sample). The renter accepts responsibility for the motorcycle from handover until return, agrees to the selected protection
              terms and deductible, to ride only with a valid licence, to stay within the daily mileage allowance ({MILES_PER_DAY} mi/day, then {formatPrice(OVERAGE_RATE, { cents: true })}/mi),
              and authorises the deposit hold of {formatPrice(booking.deposit)}.
            </div>
            <div>
              <label htmlFor="sign-name" className="mb-1 block text-sm font-semibold">Type full name to sign</label>
              <Input id="sign-name" size="large" className="h-12 max-w-sm" value={signName} onChange={(e) => setSignName(e.target.value)} placeholder={booking.customerName} autoComplete="off" />
            </div>
            <Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)}>
              <span className="text-base">I have read and accept the rental agreement.</span>
            </Checkbox>
            {signedAt && <p className="text-xs text-muted">Signed {signedAt}</p>}
          </div>
        )}

        {current === "deposit" && mode === "pickup" && (
          <div className="space-y-4">
            <p className="text-sm">Deposit: <strong>{formatPrice(booking.deposit)}</strong> <StatusTag status={holdPlaced ? "held" : "pending"} label={holdPlaced ? "Hold in place" : "No hold"} /></p>
            {!holdPlaced && (
              <Button variant="ink" size="lg" onClick={() => setHoldPlaced(true)}>Place {formatPrice(booking.deposit)} hold (simulated)</Button>
            )}
            {holdPlaced && <p className="flex items-center gap-2 text-sm text-trail"><Check className="h-4 w-4" aria-hidden="true" /> Hold confirmed. You can release the keys.</p>}
          </div>
        )}

        {current === "deposit" && mode === "return" && (
          <div className="space-y-4">
            <p className="text-sm">Deposit held: <strong>{formatPrice(booking.deposit)}</strong></p>
            {(extraCharge > 0 || damaged) && (
              <p className="rounded-md bg-caution-soft p-3 text-sm text-[#8a520f]">
                {extraCharge > 0 && `Extra miles charge ${formatPrice(extraCharge, { cents: true })}. `}
                {damaged && "Damage was recorded at inspection. "}Consider capturing part of the deposit.
              </p>
            )}
            <Radio.Group value={decision} onChange={(e) => setDecision(e.target.value)} className="flex flex-col gap-2">
              <Radio value="release"><span className="text-base">Release the full deposit</span></Radio>
              <Radio value="capture"><span className="text-base">Capture part of the deposit</span></Radio>
            </Radio.Group>
            {decision === "capture" && (
              <div className="grid gap-3 sm:max-w-md">
                <InputNumber size="large" className="!h-12 !w-full" min={0} max={booking.deposit} prefix="$" value={captureAmount} onChange={setCaptureAmount} placeholder={String(extraCharge || "")} aria-label="Amount to capture" />
                <Input.TextArea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" aria-label="Reason for capture" />
              </div>
            )}
          </div>
        )}

        {currentIssues.length > 0 && (
          <ul className="mt-5 space-y-1 text-xs text-muted" aria-live="polite">
            {currentIssues.map((i) => <li key={i}>• {i}</li>)}
          </ul>
        )}
      </Panel>

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-line bg-paper/95 p-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button variant="outline" size="lg" className={cn("flex-1 sm:flex-none", step === 0 && "invisible")} onClick={() => setStep((s) => Math.max(0, s - 1))}>
          Back
        </Button>
        <Button variant="brass" size="lg" className="flex-1 sm:flex-none" disabled={currentIssues.length > 0} onClick={next}>
          {isLast ? (mode === "pickup" ? "Complete handover" : "Complete return") : "Continue"}
        </Button>
      </div>
    </div>
  );
}
