"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordSiteVisit } from "@/app/actions/misc";

export function SiteVisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    void recordSiteVisit(pathname).catch(() => {});
  }, [pathname]);

  return null;
}
