import { ImageResponse } from "next/og";

export const alt = "AI Discovery — find the best AI tools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #05060f 0%, #1a1146 55%, #0b2a6b 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", fontSize: 96, fontWeight: 800 }}>AI Discovery</div>
        <div style={{ display: "flex", fontSize: 38, color: "#cbd5e1", marginTop: 24 }}>
          Discover AI websites, tools, apps and technologies.
        </div>
      </div>
    ),
    size,
  );
}
