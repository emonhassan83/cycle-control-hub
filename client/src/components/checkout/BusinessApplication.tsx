"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CheckboxField, emailRe, phoneOk, SelectField, TextField } from "./Fields";

const SERVICES = ["Motorcycle rentals", "Bike sales", "Parts and gear", "Maintenance and repair", "Guided experiences"];

interface Values {
  business: string;
  contact: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  fleet: string;
  branches: string;
}

const empty: Values = { business: "", contact: "", email: "", phone: "", city: "", state: "", fleet: "", branches: "1" };

export function BusinessApplication() {
  const [v, setV] = useState<Values>(empty);
  const [services, setServices] = useState<string[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof Values | "services", string>>>({});
  const [sent, setSent] = useState<string | null>(null);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!v.business.trim()) e.business = "Enter your business name.";
    if (!v.contact.trim()) e.contact = "Enter a contact name.";
    if (!emailRe.test(v.email.trim())) e.email = "Enter a valid email address.";
    if (!phoneOk(v.phone)) e.phone = "Enter a phone number with at least 10 digits.";
    if (!v.city.trim()) e.city = "Enter your city.";
    if (!/^[A-Za-z]{2}$/.test(v.state.trim())) e.state = "Use the 2-letter state code.";
    if (!/^\d+$/.test(v.fleet) || Number(v.fleet) < 1) e.fleet = "Enter your approximate fleet size.";
    if (services.length === 0) e.services = "Select at least one service.";
    setErrors(e);
    if (Object.keys(e).length === 0) setSent(v.email.trim());
  };

  if (sent) {
    return (
      <div role="status" className="rounded-md border border-line bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-trail" aria-hidden="true" />
        <h3 className="display mt-4 text-4xl">Application received</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Thanks. Our partnerships team will review your application and email {sent} within 2 business days. This is a Phase 1 demo; nothing was submitted.
        </p>
        <Button variant="outline" className="mt-6" onClick={() => { setSent(null); setV(empty); setServices([]); }}>
          Submit another
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-md border border-line bg-white p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField label="Business name" autoComplete="organization" value={v.business} onChange={set("business")} error={errors.business} />
        <TextField label="Contact name" autoComplete="name" value={v.contact} onChange={set("contact")} error={errors.contact} />
        <TextField label="Email" type="email" autoComplete="email" value={v.email} onChange={set("email")} error={errors.email} />
        <TextField label="Phone" type="tel" autoComplete="tel" value={v.phone} onChange={set("phone")} error={errors.phone} />
        <TextField label="City" autoComplete="address-level2" value={v.city} onChange={set("city")} error={errors.city} />
        <TextField label="State" autoComplete="address-level1" maxLength={2} value={v.state} onChange={(e) => { setV((s) => ({ ...s, state: e.target.value.toUpperCase() })); setErrors((er) => ({ ...er, state: undefined })); }} error={errors.state} />
        <TextField label="Fleet size" inputMode="numeric" value={v.fleet} onChange={set("fleet")} error={errors.fleet} hint="Approximate number of motorcycles." />
        <SelectField label="Branches" value={v.branches} onChange={set("branches")}>
          {["1", "2", "3", "4", "5", "6+"].map((n) => <option key={n} value={n}>{n}</option>)}
        </SelectField>
      </div>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.08em]">Services offered</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <CheckboxField
              key={s}
              label={s}
              checked={services.includes(s)}
              onChange={(e) => {
                setServices((cur) => (e.target.checked ? [...cur, s] : cur.filter((x) => x !== s)));
                setErrors((er) => ({ ...er, services: undefined }));
              }}
            />
          ))}
        </div>
        {errors.services && <p role="alert" className="mt-2 text-xs font-medium text-signal">{errors.services}</p>}
      </fieldset>
      <Button type="submit" size="lg" className="w-full sm:w-auto">Submit application</Button>
    </form>
  );
}
