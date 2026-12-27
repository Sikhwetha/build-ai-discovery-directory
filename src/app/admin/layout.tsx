import type { Metadata } from "next";
import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { ExternalLink, LogOut, Sparkles } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { AdminNav } from "@/components/admin-nav";
import { db } from "@/db";
import { notifications, reviews, tools } from "@/db/schema";
import { ROLE_LABEL, isModeratorRole, requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side DB role check on every admin render (pages and actions re-check as well).
  const user = await requireStaff();
  const canModerate = isModeratorRole(user.role);
  const isAdmin = user.role === "admin";

  const [[{ pending }], [{ pendingReviews }], [{ unread }]] = canModerate
    ? await Promise.all([
        db.select({ pending: count() }).from(tools).where(eq(tools.status, "pending")),
        db.select({ pendingReviews: count() }).from(reviews).where(eq(reviews.status, "pending")),
        db.select({ unread: count() }).from(notifications).where(eq(notifications.read, false)),
      ])
    : [[{ pending: 0 }], [{ pendingReviews: 0 }], [{ unread: 0 }]];

  const items = [
    { href: "/admin", label: "Overview", icon: "overview" },
    ...(canModerate ? [{ href: "/admin/analytics", label: "Analytics", icon: "analytics" }] : []),
    { href: "/admin/tools", label: canModerate ? "AI tools" : "My listings", icon: "tools" },
    ...(canModerate
      ? [
          { href: "/admin/submissions", label: "Submissions", icon: "submissions", badge: pending },
          { href: "/admin/categories", label: "Categories", icon: "categories" },
          { href: "/admin/reviews", label: "Reviews", icon: "reviews", badge: pendingReviews },
        ]
      : []),
    ...(isAdmin
      ? [
          { href: "/admin/users", label: "Users & Team", icon: "users" },
          { href: "/admin/settings", label: "Settings", icon: "settings" },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-white/10 bg-navy lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:block">
          <Link href="/admin" className="flex items-center gap-2.5 font-bold text-white">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500">
              <Sparkles className="size-4" />
            </span>
            {isAdmin ? "Admin" : ROLE_LABEL[user.role]}
            {unread > 0 && <span className="rounded-full bg-violet-500 px-2 py-0.5 text-xs">{unread}</span>}
          </Link>
          <p className="mt-1 hidden truncate text-xs text-slate-500 lg:block">{user.email}</p>
          <p className="hidden text-[11px] font-medium text-violet-300/80 lg:block">{ROLE_LABEL[user.role]}</p>
        </div>
        <AdminNav items={items} />
        <div className="hidden space-y-2 border-t border-white/10 p-4 lg:absolute lg:inset-x-0 lg:bottom-0 lg:block">
          <Link href="/" className="btn-ghost w-full btn-sm">
            <ExternalLink className="size-4" /> View site
          </Link>
          <form action={logout}>
            <button className="btn-ghost w-full btn-sm">
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">{children}</div>
    </div>
  );
}
