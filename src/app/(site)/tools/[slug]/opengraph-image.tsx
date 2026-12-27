import { ImageResponse } from "next/og";
import { getToolBySlug } from "@/lib/queries";
import { PRICING_LABEL } from "@/lib/utils";

export const alt = "AI tool on AI Discovery";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = await getToolBySlug(slug);
  const name = tool?.name ?? "AI Discovery";
  const desc = tool?.shortDescription ?? "Discover the best AI tools";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #05060f 0%, #1a1146 55%, #0b2a6b 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, color: "#a78bfa", fontWeight: 700 }}>AI Discovery</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{name.slice(0, 40)}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#cbd5e1", marginTop: 24, lineHeight: 1.3 }}>{desc.slice(0, 140)}</div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 26 }}>
          {tool && (
            <>
              <div style={{ display: "flex", padding: "8px 20px", borderRadius: 999, background: "rgba(124,58,237,0.35)" }}>{tool.categoryName}</div>
              <div style={{ display: "flex", padding: "8px 20px", borderRadius: 999, background: "rgba(59,130,246,0.35)" }}>{PRICING_LABEL[tool.pricing]}</div>
              {tool.reviewCount > 0 && tool.avgRating != null && (
                <div style={{ display: "flex", padding: "8px 20px", borderRadius: 999, background: "rgba(251,191,36,0.25)" }}>
                  {tool.avgRating.toFixed(1)} / 5 · {tool.reviewCount} reviews
                </div>
              )}
            </>
          )}
        </div>
      </div>
    ),
    size,
  );
}
