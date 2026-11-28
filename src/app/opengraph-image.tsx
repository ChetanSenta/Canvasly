import { ImageResponse } from "next/og";

export const alt = "Live Board collaborative whiteboard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, width: "100%", height: "100%", padding: 96, backgroundColor: "#faf9f6", color: "#292723" }}>
      <div style={{ fontSize: 94, fontWeight: 700 }}>Live Board</div>
      <div style={{ fontSize: 42 }}>A collaborative whiteboard for drawing and planning</div>
    </div>,
    size,
  );
}
