"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { forgotPassword, login, register, resetPassword, type FormState } from "@/lib/auth-actions";

const submitClass =
  "h-12 w-full rounded-sm bg-ink text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-graphite disabled:cursor-wait disabled:opacity-60";

function FormError({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="rounded-sm border border-signal/30 bg-signal-soft px-3 py-2 text-sm text-signal">
      {state.error}
    </p>
  );
}

function FieldError({ state, name }: { state: FormState; name: string }) {
  const msg = state.fieldErrors?.[name];
  return msg ? <p className="mt-1.5 text-xs text-signal">{msg}</p> : null;
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      {notice && (
        <p role="status" className="rounded-sm border border-trail/30 bg-trail-soft px-3 py-2 text-sm text-trail">
          {notice}
        </p>
      )}
      <FormError state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="field-light h-12 w-full" placeholder="you@example.com" />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-semibold">Password</label>
          <Link href="/forgot-password" className="text-xs text-muted hover:text-ink">Forgot password?</Link>
        </div>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field-light h-12 w-full" />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(register, {});
  return (
    <form action={action} className="mt-8 space-y-4">
      <FormError state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="first" className="mb-1.5 block text-sm font-semibold">First name</label>
          <input id="first" name="firstName" required autoComplete="given-name" className="field-light h-12 w-full" />
        </div>
        <div>
          <label htmlFor="last" className="mb-1.5 block text-sm font-semibold">Last name</label>
          <input id="last" name="lastName" required autoComplete="family-name" className="field-light h-12 w-full" />
        </div>
      </div>
      <FieldError state={state} name="name" />
      <div>
        <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold">Email</label>
        <input id="reg-email" name="email" type="email" required autoComplete="email" className="field-light h-12 w-full" />
        <FieldError state={state} name="email" />
      </div>
      <div>
        <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold">Password</label>
        <input
          id="reg-password"
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className="field-light h-12 w-full"
          aria-describedby="pw-hint"
        />
        <p id="pw-hint" className="mt-1.5 text-xs text-muted">At least 8 characters, with a letter and a number.</p>
        <FieldError state={state} name="password" />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-xs text-muted">
        By creating an account you agree to the <Link href="/legal/terms" className="underline">Terms</Link> and{" "}
        <Link href="/legal/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, {});
  if (state.ok) {
    return (
      <div role="status" className="mt-8 rounded-md border border-line bg-white p-6">
        <MailCheck className="h-8 w-8 text-trail" aria-hidden="true" />
        <p className="mt-3 font-semibold">Check your inbox</p>
        <p className="mt-1 text-sm text-muted">{state.message} The link expires in 30 minutes.</p>
      </div>
    );
  }
  return (
    <form action={action} className="mt-8 space-y-4">
      <FormError state={state} />
      <div>
        <label htmlFor="fp-email" className="mb-1.5 block text-sm font-semibold">Email</label>
        <input id="fp-email" name="email" type="email" required autoComplete="email" className="field-light h-12 w-full" />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token, invite }: { token: string; invite: boolean }) {
  const [state, action, pending] = useActionState(resetPassword, {});
  return (
    <form action={action} className="mt-8 space-y-4">
      <FormError state={state} />
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="rp-password" className="mb-1.5 block text-sm font-semibold">{invite ? "Choose a password" : "New password"}</label>
        <input id="rp-password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="field-light h-12 w-full" />
        <FieldError state={state} name="password" />
      </div>
      <div>
        <label htmlFor="rp-confirm" className="mb-1.5 block text-sm font-semibold">Confirm password</label>
        <input id="rp-confirm" name="confirm" type="password" required autoComplete="new-password" className="field-light h-12 w-full" />
        <FieldError state={state} name="confirm" />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Saving…" : invite ? "Set password" : "Update password"}
      </button>
    </form>
  );
}
