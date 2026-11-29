import type { Metadata } from "next";
import Link from "next/link";
import { signInAsDemo } from "@/lib/auth-actions";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="display text-5xl">Create account</h1>
      <p className="mt-2 text-sm text-muted">
        Already riding with us? <Link href="/login" className="font-semibold text-ink underline underline-offset-4">Sign in</Link>
      </p>

      {/* Phase 1: submitting signs in to the demo customer account. Phase 3 calls POST /auth/register. */}
      <form action={signInAsDemo} className="mt-8 space-y-4">
        <input type="hidden" name="role" value="customer" />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="first" className="mb-1.5 block text-sm font-semibold">First name</label>
            <input id="first" name="firstName" required autoComplete="given-name" className="field-light h-12 w-full" />
          </div>
          <div>
            <label htmlFor="last" className="mb-1.5 block text-sm font-semibold">Last name</label>
            <input id="last" name="lastName" required autoComplete="family-name" className="field-light h-12 w-full" />
          </div>
        </div>
        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold">Email</label>
          <input id="reg-email" name="email" type="email" required autoComplete="email" className="field-light h-12 w-full" />
        </div>
        <div>
          <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold">Password</label>
          <input id="reg-password" name="password" type="password" required minLength={10} autoComplete="new-password" className="field-light h-12 w-full" aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1.5 text-xs text-muted">At least 10 characters.</p>
        </div>
        <label className="flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" name="marketing" className="mt-1 h-4 w-4 accent-[#16181c]" />
          Send me route ideas, new arrivals and member deals.
        </label>
        <button type="submit" className="h-12 w-full rounded-sm bg-ink text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-graphite">
          Create account
        </button>
        <p className="text-xs text-muted">
          By creating an account you agree to the <Link href="/legal/terms" className="underline">Terms</Link> and{" "}
          <Link href="/legal/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </form>

      <div className="mt-10 rounded-md border border-line bg-bone p-5">
        <p className="text-sm font-bold">Own a rental shop or dealership?</p>
        <p className="mt-1 text-sm text-muted">Business accounts include fleet, rentals, parts and payouts.</p>
        <Link href="/for-business" className="mt-3 inline-block text-sm font-semibold text-brass-strong underline-offset-4 hover:underline">
          Apply for a business account →
        </Link>
      </div>
    </>
  );
}
