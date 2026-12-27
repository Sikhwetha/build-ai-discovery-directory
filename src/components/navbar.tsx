"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogOut, Menu, Plus, ShieldCheck, Sparkles, X } from "lucide-react";
import { logout } from "@/app/actions/auth";

type Props = {
  siteName: string;
  logoSrc: string | null;
  links: { label: string; href: string }[];
  user: { displayName: string; role: "user" | "contributor" | "editor" | "admin" } | null;
};

export function Navbar({ siteName, logoSrc, links, user }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isStaff = user && (user.role === "admin" || user.role === "editor" || user.role === "contributor");
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink/80 backdrop-blur-xl">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-white" onClick={close}>
          {logoSrc ? (
            <Image src={logoSrc} alt="" width={32} height={32} className="size-8 rounded-lg object-contain" />
          ) : (
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-900/40">
              <Sparkles className="size-4.5 text-white" />
            </span>
          )}
          <span className="text-lg tracking-tight">{siteName}</span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.label + l.href}>
              <Link href={l.href} className="rounded-lg px-3 py-2 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/submit" className="btn-primary btn-sm">
            <Plus className="size-4" /> Submit a tool
          </Link>
          {isStaff && (
            <>
              <Link href="/admin" className="btn-ghost btn-sm">
                <ShieldCheck className="size-4" /> Admin
              </Link>
              <form action={logout}>
                <button className="btn-ghost btn-sm" aria-label="Sign out">
                  <LogOut className="size-4" />
                </button>
              </form>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex size-11 touch-manipulation items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-white/10 bg-navy px-4 pb-5 lg:hidden">
          <ul className="space-y-1 py-3">
            {links.map((l) => (
              <li key={l.label + l.href}>
                <Link href={l.href} onClick={close} className="block rounded-lg px-3 py-2.5 text-slate-200 hover:bg-white/5">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
            <Link href="/submit" onClick={close} className="btn-primary">
              <Plus className="size-4" /> Submit a tool
            </Link>
            {isStaff && (
              <>
                <Link href="/admin" onClick={close} className="btn-ghost">
                  <ShieldCheck className="size-4" /> Admin dashboard
                </Link>
                <form action={logout}>
                  <button className="btn-ghost w-full">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
