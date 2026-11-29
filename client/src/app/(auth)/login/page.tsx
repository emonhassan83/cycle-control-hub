import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { roleLabels } from "@/config/portals";
import { signInAsDemo } from "@/lib/auth-actions";
import { demoUsers } from "@/lib/mock/ops";
import { ROLES } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

const roleBlurb: Record<string, string> = {
  super_admin: "Platform analytics, business approvals, commissions",
  business_owner: "Fleet, rentals, sales, stock and finance",
  staff: "Today's pickups, returns, orders and inventory",
  mechanic: "Assigned jobs, inspections and parts usage",
  customer: "Rentals, orders, My Garage and membership",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  return (
    <>
      <h1 className="display text-5xl">Sign in</h1>
      <p className="mt-2 text-sm text-muted">
        New to CycleHub? <Link href="/register" className="font-semibold text-ink underline underline-offset-4">Create an account</Link>
      </p>

      <form className="mt-8 space-y-4" aria-describedby="login-phase-note">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" className="field-light h-12 w-full" placeholder="you@example.com" />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-semibold">Password</label>
            <Link href="/forgot-password" className="text-xs text-muted hover:text-ink">Forgot password?</Link>
          </div>
          <input id="password" name="password" type="password" autoComplete="current-password" className="field-light h-12 w-full" />
        </div>
        <button type="button" disabled className="h-12 w-full rounded-sm bg-ink text-xs font-bold uppercase tracking-[0.1em] text-white opacity-50">
          Sign in
        </button>
        <p id="login-phase-note" className="text-xs text-muted">
          Email sign-in connects to the API in Phase 3. Use a demo account below to explore each portal.
        </p>
      </form>

      <div className="mt-10">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="eyebrow text-muted">Demo accounts</span>
          <span className="h-px flex-1 bg-line" />
        </div>
        <ul className="mt-5 space-y-2">
          {ROLES.map((role) => (
            <li key={role}>
              <form action={signInAsDemo}>
                <input type="hidden" name="role" value={role} />
                {next && <input type="hidden" name="next" value={next} />}
                <button
                  type="submit"
                  className="group flex w-full items-center gap-4 rounded-md border border-line bg-white p-4 text-left transition-colors hover:border-ink"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brass text-sm font-bold text-ink">
                    {demoUsers[role].avatarInitials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{roleLabels[role]}</span>
                    <span className="block truncate text-xs text-muted">{roleBlurb[role]}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
