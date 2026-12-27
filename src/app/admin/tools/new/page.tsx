import { createToolAdmin } from "@/app/actions/admin";
import { AdminHeader } from "@/components/admin";
import { ToolForm } from "@/components/tool-form";
import { isModeratorRole, requireStaff } from "@/lib/auth";
import { getCategories } from "@/lib/queries";

export const metadata = { title: "New listing" };

export default async function NewTool() {
  const actor = await requireStaff();
  const canPublish = isModeratorRole(actor.role);
  const cats = await getCategories();
  return (
    <>
      <AdminHeader
        title="Create listing"
        subtitle={
          canPublish
            ? "Admin and editor listings can be published immediately."
            : "Guest poster listings are submitted as Pending for admin or editor approval."
        }
      />
      <div className="max-w-3xl">
        <ToolForm
          action={createToolAdmin}
          admin={canPublish}
          staff
          submitLabel={canPublish ? "Create listing" : "Submit for approval"}
          categories={cats.map((c) => ({ id: c.id, name: c.name }))}
        />
      </div>
    </>
  );
}
