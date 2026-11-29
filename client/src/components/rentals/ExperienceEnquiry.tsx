"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Mock enquiry form: validates locally, shows a success state, sends nothing. */
export function ExperienceEnquiry({ experience }: { experience: string }) {
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next: Record<string, string> = {};
    if (!String(f.get("name") ?? "").trim()) next.name = "Please enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(String(f.get("email") ?? ""))) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length === 0) setSent(true);
  }

  if (sent) {
    return (
      <div role="status" className="rounded-md border border-trail/40 bg-trail-soft p-6">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-trail"><Check className="h-5 w-5" /></span>
        <p className="mt-3 font-bold">Enquiry received (demo)</p>
        <p className="mt-1 text-sm text-muted">A ride planner would reply within one business day about {experience}. Nothing was sent in Phase 1.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="enq-name" className="eyebrow mb-1.5 block text-muted">Name</label>
        <input id="enq-name" name="name" autoComplete="name" className="field-light w-full" aria-invalid={Boolean(errors.name) || undefined} />
        {errors.name && <p role="alert" className="mt-1 text-xs font-medium text-signal">{errors.name}</p>}
      </div>
      <div>
        <label htmlFor="enq-email" className="eyebrow mb-1.5 block text-muted">Email</label>
        <input id="enq-email" name="email" type="email" autoComplete="email" className="field-light w-full" aria-invalid={Boolean(errors.email) || undefined} />
        {errors.email && <p role="alert" className="mt-1 text-xs font-medium text-signal">{errors.email}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="enq-riders" className="eyebrow mb-1.5 block text-muted">Riders</label>
          <select id="enq-riders" name="riders" className="field-light w-full" defaultValue="2">
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="enq-date" className="eyebrow mb-1.5 block text-muted">Preferred month</label>
          <input id="enq-date" name="month" type="month" className="field-light w-full" />
        </div>
      </div>
      <div>
        <label htmlFor="enq-msg" className="eyebrow mb-1.5 block text-muted">Anything we should know?</label>
        <textarea id="enq-msg" name="message" rows={3} className="field-light w-full py-3" />
      </div>
      <Button type="submit" size="lg" className="w-full">Enquire / book</Button>
    </form>
  );
}
