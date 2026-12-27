"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Inbox, Layers, LayoutDashboard, MessageSquare, Settings, Shapes, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  analytics: BarChart3,
  tools: Layers,
  submissions: Inbox,
  categories: Shapes,
  users: Users,
  reviews: MessageSquare,
  settings: Settings,
};

export function AdminNav({ items }: { items: { href: string; label: string; icon: string; badge?: number }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((i) => {
        const Icon = icons[i.icon] ?? LayoutDashboard;
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition",
              active ? "bg-gradient-to-r from-violet-600/30 to-blue-600/20 text-white ring-1 ring-violet-400/30" : "text-slate-400 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="size-4.5" />
            {i.label}
            {!!i.badge && <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">{i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
