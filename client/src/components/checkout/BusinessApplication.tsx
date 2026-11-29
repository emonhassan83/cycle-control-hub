"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { applyForBusiness } from "@/lib/actions/account";
import type { Plan } from "@/types";
import { emailRe, phoneOk, SelectField, TextAreaField, TextField } from "./Fields";

interface Values {
  name: string;
  email: string;
  phone: string;
  website: string;
  description: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  planCode: string;
}

export function BusinessApplication({ plans, user }: { plans: Plan[]; user: { name: string; email: string; role: string } | null }) {
  const router = useRouter();
  const [v, setV] = useState<Values>({ name: "", email: user?.email ?? "", phone: "", website: "", description: "", line1: "", city: "", state: "", postalCode: "", planCode: plans[0]?.id ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (!user)
    return (
      <div className="rounded-md border border-line bg-white p-8 text-center">
        <h3 className="display text-3xl">Sign in to apply</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Your application is linked to your CycleHub account, so you can follow its approval and manage your business afterwards.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/login?next=/for-business">Sign in</ButtonLink>
          <ButtonLink href="/register" variant="outline">Create an account</ButtonLink>
        </div>
      </div>
    );

  if (user.role !== "customer" && !sent)
    return (
      <div className="rounded-md border border-line bg-white p-8 text-center">
        <h3 className="display text-3xl">You already have a business role</h3>
        <p className="mt-2 text-sm text-muted">Applications are for customer accounts. Open your portal to manage your business.</p>
        <ButtonLink href="/business" className="mt-6">Open portal</ButtonLink>
      </div>
    );

  if (sent)
    return (
      <div role="status" className="rounded-md border border-line bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-trail" aria-hidden="true" />
        <h3 className="display mt-4 text-4xl">Application received</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Thanks. Your application is pending approval by the CycleHub team. You can follow it from your business portal.</p>
        <Link href="/business" className="mt-6 inline-block text-sm font-semibold text-brass-strong underline">Go to /business</Link>
      </div>
    );

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = k === "state" ? e.target.value.toUpperCase() : e.target.value;
    setV((s) => ({ ...s, [k]: val }));
    setErrors((er) => ({ ...er, [k]: "" }));
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!v.name.trim()) e.name = "Enter your business name.";
    if (!emailRe.test(v.email.trim())) e.email = "Enter a valid email address.";
    if (v.phone && !phoneOk(v.phone)) e.phone = "Enter a phone number with at least 10 digits.";
    if (v.line1 || v.city || v.state || v.postalCode) {
      if (!v.line1.trim()) e.line1 = "Enter the street address.";
      if (!v.city.trim()) e.city = "Enter your city.";
      if (!/^[A-Za-z]{2}$/.test(v.state.trim())) e.state = "Use the 2-letter state code.";
      if (!v.postalCode.trim()) e.postalCode = "Enter the ZIP code.";
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setError("");
    start(async () => {
      const hasAddr = v.line1.trim();
      const r = await applyForBusiness({
        name: v.name.trim(),
        email: v.email.trim(),
        phone: v.phone.trim() || undefined,
        website: v.website.trim() || undefined,
        description: v.description.trim() || undefined,
        address: hasAddr ? { line1: v.line1.trim(), city: v.city.trim(), state: v.state.trim(), postalCode: v.postalCode.trim() } : undefined,
        planCode: v.planCode || undefined,
      });
      if (!r.ok) {
        setError(r.error);
        if (r.fieldErrors) setErrors(r.fieldErrors);
        return;
      }
      setSent(true);
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-md border border-line bg-white p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField label="Business name" autoComplete="organization" value={v.name} onChange={set("name")} error={errors.name} />
        <TextField label="Business email" type="email" autoComplete="email" value={v.email} onChange={set("email")} error={errors.email} />
        <TextField label="Phone (optional)" type="tel" autoComplete="tel" value={v.phone} onChange={set("phone")} error={errors.phone} />
        <TextField label="Website (optional)" type="url" value={v.website} onChange={set("website")} error={errors.website} />
        <TextField className="sm:col-span-2" label="Street address (optional)" autoComplete="address-line1" value={v.line1} onChange={set("line1")} error={errors.line1} />
        <TextField label="City" autoComplete="address-level2" value={v.city} onChange={set("city")} error={errors.city} />
        <div className="grid grid-cols-2 gap-5">
          <TextField label="State" autoComplete="address-level1" maxLength={2} value={v.state} onChange={set("state")} error={errors.state} />
          <TextField label="ZIP" autoComplete="postal-code" value={v.postalCode} onChange={set("postalCode")} error={errors.postalCode} />
        </div>
        {plans.length > 0 && (
          <SelectField label="Plan" value={v.planCode} onChange={set("planCode")}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </SelectField>
        )}
      </div>
      <TextAreaField label="About your business (optional)" value={v.description} onChange={set("description")} error={errors.description} placeholder="Fleet size, services, locations." />
      {error && <p role="alert" className="text-sm font-medium text-signal">{error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">{pending ? "Submitting…" : "Submit application"}</Button>
    </form>
  );
}
