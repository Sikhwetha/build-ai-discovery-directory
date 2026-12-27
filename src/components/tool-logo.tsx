"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

const sizes = { sm: "size-8 text-sm", md: "size-12 text-lg", lg: "size-20 text-3xl" };
const px = { sm: 32, md: 48, lg: 80 };

export function ToolLogo({ src, name, size = "md", className }: { src: string | null; name: string; size?: keyof typeof sizes; className?: string }) {
  const [failed, setFailed] = useState(false);
  const base = cn("shrink-0 overflow-hidden rounded-xl", sizes[size], className);
  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={cn(base, "flex items-center justify-center bg-gradient-to-br from-violet-600/40 to-blue-600/40 font-bold text-white ring-1 ring-white/10")}
      >
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }
  const canOptimize = src.startsWith("/api/files/") || src.startsWith("https://www.google.com/s2/favicons");
  return (
    <Image
      src={src}
      alt={`${name} logo`}
      width={px[size]}
      height={px[size]}
      unoptimized={!canOptimize}
      onError={() => setFailed(true)}
      className={cn(base, "bg-white/10 object-contain p-1 ring-1 ring-white/10")}
    />
  );
}
