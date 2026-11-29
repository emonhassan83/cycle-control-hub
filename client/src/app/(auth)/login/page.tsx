import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Sign in" };

/** Seeded development accounts (server `npm run seed`); never shown in production builds. */
const DEV_ACCOUNTS = [
  ["Super admin", "admin@cyclehub.example"],
  ["Business owner", "owner@ironhorizon.example"],
  ["Staff", "riley@ironhorizon.example"],
  ["Mechanic", "sam@ironhorizon.example"],
  ["Customer", "jordan@example.com"],
] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;

  return (
    <>
      <h1 className="display text-5xl">Sign in</h1>
      <p className="mt-2 text-sm text-muted">
        New to CycleHub?{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-ink underline underline-offset-4">
          Create an account
        </Link>
      </p>

      <LoginForm next={next} notice={reset ? "Password updated. Sign in with your new password." : undefined} />

      {process.env.NODE_ENV !== "production" && (
        <div className="mt-10 rounded-md border border-dashed border-line bg-bone p-5 text-sm">
          <p className="font-bold">Development accounts</p>
          <p className="mt-1 text-xs text-muted">Seeded demo data · password <code className="font-semibold text-ink">Password123</code></p>
          <ul className="mt-3 space-y-1">
            {DEV_ACCOUNTS.map(([label, email]) => (
              <li key={email} className="flex justify-between gap-3">
                <span className="text-muted">{label}</span>
                <code className="truncate">{email}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
