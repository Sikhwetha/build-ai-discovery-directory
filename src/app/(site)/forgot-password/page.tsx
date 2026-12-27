import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
  alternates: { canonical: "/forgot-password" },
};

export default async function ForgotPasswordPage() {
  if (await getCurrentUser()) redirect("/account");
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-2 text-center text-3xl font-bold text-white">Forgot your password?</h1>
      <p className="mb-8 text-center text-slate-400">Enter your email address and we&apos;ll send you a reset link.</p>
      <ForgotPasswordForm />
    </div>
  );
}
