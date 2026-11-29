import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="display text-5xl">Create account</h1>
      <p className="mt-2 text-sm text-muted">
        Already riding with us?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>

      <RegisterForm next={next} />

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
