import type { Metadata } from "next";
import { submitTool } from "@/app/actions/submit";
import { ToolForm } from "@/components/tool-form";
import { issueFormToken } from "@/lib/bot-guard";
import { getCategories } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Submit an AI website",
  description: "Submit your AI website or tool to be reviewed and listed in the AI Discovery directory.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/submit" },
};

export default async function SubmitPage() {
  const categories = await getCategories();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Submit an AI website</h1>
      <p className="mt-2 mb-8 text-slate-400">
        Every submission is reviewed by an administrator before it appears publicly. No account required.
      </p>
      <ToolForm action={submitTool} categories={categories.map((c) => ({ id: c.id, name: c.name }))} logoRequired botToken={issueFormToken()} />
    </div>
  );
}
