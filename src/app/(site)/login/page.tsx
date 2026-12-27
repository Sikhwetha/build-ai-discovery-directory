import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { firstParam, safeNext } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false }, alternates: { canonical: "/login" } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(firstParam(params.next));
  const resetSuccess = firstParam(params.reset) === "1";
  if (await getCurrentUser()) redirect(next);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-2 text-center text-3xl font-bold text-white">Welcome back</h1>
      <p className="mb-8 text-center text-slate-400">Sign in to submit tools and write reviews.</p>
      {resetSuccess && (
        <p role="status" className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          Your password has been reset. Sign in with your new password.
        </p>
      )}
      <AuthForm mode="login" next={next} />
    </div>
  );
}
