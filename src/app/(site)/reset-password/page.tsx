import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth-form";
import { getCurrentUser, verifyPasswordResetToken } from "@/lib/auth";
import { firstParam } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
  alternates: { canonical: "/reset-password" },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await getCurrentUser()) redirect("/account");
  const token = firstParam((await searchParams).token) ?? "";
  const valid = token ? await verifyPasswordResetToken(token) : null;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-2 text-center text-3xl font-bold text-white">Set a new password</h1>
      <p className="mb-8 text-center text-slate-400">Choose a strong password for your account.</p>
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="card space-y-5 p-6 text-center sm:p-8">
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            This password reset link is invalid or has expired.
          </p>
          <Link href="/forgot-password" className="btn-primary inline-flex w-full justify-center">
            Request a new reset link
          </Link>
        </div>
      )}
    </div>
  );
}
