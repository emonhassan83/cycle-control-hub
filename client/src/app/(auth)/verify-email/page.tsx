import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, CircleX } from "lucide-react";
import { verifyEmail } from "@/lib/auth-actions";

export const metadata: Metadata = { title: "Confirm email" };

/** Target of the confirmation email sent at sign-up (`?token=…`). */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await verifyEmail(token) : false;

  return (
    <>
      {ok ? <CircleCheck className="h-10 w-10 text-trail" aria-hidden="true" /> : <CircleX className="h-10 w-10 text-signal" aria-hidden="true" />}
      <h1 className="display mt-4 text-5xl">{ok ? "Email confirmed" : "Link expired"}</h1>
      <p className="mt-3 text-sm text-muted">
        {ok ? "Thanks — your email address is confirmed." : "This confirmation link is invalid or has already been used."}
      </p>
      <Link href="/account" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4">Go to my account</Link>
    </>
  );
}
