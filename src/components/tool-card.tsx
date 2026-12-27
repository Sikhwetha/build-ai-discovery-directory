import Link from "next/link";
import { Sparkles } from "lucide-react";
import { ToolLogo } from "@/components/tool-logo";
import { PricingBadge, RatingSummary } from "@/components/ui";
import type { ToolCardData } from "@/lib/queries";
import { formatDate, toolLogoSrc } from "@/lib/utils";

export function ToolCard({ tool }: { tool: ToolCardData }) {
  return (
    <article className="group card relative flex flex-col p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-500/40 hover:bg-white/[0.05] hover:shadow-xl hover:shadow-violet-900/20">
      <div className="flex items-start gap-3">
        <ToolLogo src={toolLogoSrc(tool)} name={tool.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-white">
            <Link href={`/tools/${tool.slug}`} className="after:absolute after:inset-0 after:content-['']">
              {tool.name}
            </Link>
          </h3>
          <Link
            href={`/categories/${tool.categorySlug}`}
            className="relative z-10 text-xs text-violet-300 hover:text-violet-200 hover:underline"
          >
            {tool.categoryName}
          </Link>
        </div>
        {tool.isFeatured && (
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-200 ring-1 ring-violet-400/30">
            <Sparkles className="size-3" /> Featured
          </span>
        )}
      </div>
      <p className="mt-4 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-400">{tool.shortDescription}</p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <RatingSummary avg={tool.avgRating} count={tool.reviewCount} />
        <PricingBadge pricing={tool.pricing} />
      </div>
      <div className="mt-3 border-t border-white/5 pt-3 text-xs text-slate-500">
        Added <time dateTime={tool.publishedAt?.toISOString()}>{formatDate(tool.publishedAt)}</time>
      </div>
    </article>
  );
}

export function ToolGrid({ tools }: { tools: ToolCardData[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t) => (
        <ToolCard key={t.id} tool={t} />
      ))}
    </div>
  );
}
