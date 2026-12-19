import { ImageResponse } from "next/og";

export const alt = "IPviral, le proxy des créateurs de contenu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: 72, color: "#0f172a" }}>
        <div style={{ display: "flex", fontSize: 52, letterSpacing: -2 }}><span style={{ color: "#0a55ff", fontWeight: 800 }}>IP</span>VIRAL</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 84, lineHeight: 1.05, letterSpacing: -4, fontWeight: 700 }}>
          <span>Publiez depuis l&apos;Afrique.</span>
          <span style={{ color: "#0a55ff" }}>Visez les marchés qui paient.</span>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#475569" }}>IP fixes et dédiées, payées en Mobile Money</div>
      </div>
    ),
    size,
  );
}
