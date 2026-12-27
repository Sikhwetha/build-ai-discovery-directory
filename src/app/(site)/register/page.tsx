import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { firstParam, safeNext } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false }, alternates: { canonical: "/register" } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNext(firstParam((await searchParams).next));
  if (await getCurrentUser()) redirect(next);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-2 text-center text-3xl font-bold text-white">Create your account</h1>
      <p className="mb-8 text-center text-slate-400">Join to submit AI websites and review the tools you use.</p>
      <AuthForm mode="register" next={next} />
    </div>
  );
}
