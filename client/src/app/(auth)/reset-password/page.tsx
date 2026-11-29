import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Choose a new password" };

/** Target of the reset and team-invite emails (`?token=…[&invite=1]`). */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; invite?: string }> }) {
  const { token, invite } = await searchParams;
  const isInvite = invite === "1";

  if (!token) {
    return (
      <>
        <h1 className="display text-5xl">Link not valid</h1>
        <p className="mt-3 text-sm text-muted">This link is missing its token. Request a new one to continue.</p>
        <Link href="/forgot-password" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4">Request a new link</Link>
      </>
    );
  }

  return (
    <>
      <h1 className="display text-5xl">{isInvite ? "Welcome aboard" : "New password"}</h1>
      <p className="mt-2 text-sm text-muted">
        {isInvite ? "Choose a password to activate your team account." : "Choose a new password for your account."}
      </p>
      <ResetPasswordForm token={token} invite={isInvite} />
    </>
  );
}
