"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";

/** Phase 1: confirmation only. Phase 3 calls POST /auth/forgot-password. */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);

  if (sent) {
    return (
      <div role="status" className="mt-8 rounded-md border border-line bg-white p-6">
        <MailCheck className="h-8 w-8 text-trail" aria-hidden="true" />
        <p className="mt-3 font-semibold">Check your inbox</p>
        <p className="mt-1 text-sm text-muted">
          If an account exists for <span className="font-semibold text-ink">{sent}</span>, a reset link is on its way. It expires in 15 minutes.
        </p>
      </div>
    );
  }

  return (
    <form
      className="mt-8 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSent(String(new FormData(e.currentTarget).get("email")));
      }}
    >
      <div>
        <label htmlFor="fp-email" className="mb-1.5 block text-sm font-semibold">Email</label>
        <input id="fp-email" name="email" type="email" required autoComplete="email" className="field-light h-12 w-full" />
      </div>
      <button type="submit" className="h-12 w-full rounded-sm bg-ink text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-graphite">
        Send reset link
      </button>
    </form>
  );
}
