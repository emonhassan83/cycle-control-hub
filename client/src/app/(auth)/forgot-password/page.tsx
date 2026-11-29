import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="display text-5xl">Reset password</h1>
      <p className="mt-2 text-sm text-muted">Enter your email and we&apos;ll send a reset link.</p>
      <ForgotPasswordForm />
      <p className="mt-8 text-sm">
        <Link href="/login" className="font-semibold underline underline-offset-4">Back to sign in</Link>
      </p>
    </>
  );
}
