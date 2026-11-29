import { ImageResponse } from "next/og";

export const alt = "Canvasly collaborative whiteboard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, width: "100%", height: "100%", padding: 96, backgroundColor: "#faf9f6", color: "#292723" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 104, height: 104, borderRadius: 24, background: "#292723", color: "#faf9f6", fontSize: 72, fontWeight: 700 }}>C</div>
        <div style={{ fontSize: 94, fontWeight: 700 }}>Canvasly</div>
      </div>
      <div style={{ fontSize: 42 }}>Draw, plan, and share ideas together.</div>
    </div>,
    size,
  );
}
