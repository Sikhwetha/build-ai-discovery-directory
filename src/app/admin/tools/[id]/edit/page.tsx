import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { updateToolAdmin } from "@/app/actions/admin";
import { AdminHeader } from "@/components/admin";
import { ToolForm } from "@/components/tool-form";
import { db } from "@/db";
import { toolScreenshots, tools } from "@/db/schema";
import { isModeratorRole, requireStaff } from "@/lib/auth";
import { getCategories } from "@/lib/queries";

export const metadata = { title: "Edit listing" };

export default async function EditTool({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  const canPublish = isModeratorRole(actor.role);
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [tool] = await db.select().from(tools).where(eq(tools.id, id)).limit(1);
  if (!tool) notFound();
  if (!canPublish && tool.submittedBy !== actor.id) notFound();
  const [cats, shots] = await Promise.all([
    getCategories(),
    db.select({ id: toolScreenshots.id, fileId: toolScreenshots.fileId }).from(toolScreenshots).where(eq(toolScreenshots.toolId, id)).orderBy(asc(toolScreenshots.position)),
  ]);
  return (
    <>
      <AdminHeader
        title={`Edit ${tool.name}`}
        subtitle={canPublish ? `Slug: /tools/${tool.slug}` : "Saving changes will send this listing back for approval."}
      />
      <div className="max-w-3xl">
        <ToolForm
          action={updateToolAdmin}
          admin={canPublish}
          staff
          submitLabel="Save changes"
          categories={cats.map((c) => ({ id: c.id, name: c.name }))}
          initial={{ ...tool, screenshots: shots }}
        />
      </div>
    </>
  );
}
