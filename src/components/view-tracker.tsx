"use client";

import { useEffect } from "react";
import { recordView } from "@/app/actions/misc";

export function ViewTracker({ toolId }: { toolId: string }) {
  useEffect(() => {
    void recordView(toolId).catch(() => {});
  }, [toolId]);
  return null;
}
