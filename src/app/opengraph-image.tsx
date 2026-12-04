import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Canvasly collaborative whiteboard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/canvasly-logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, width: "100%", height: "100%", padding: 96, backgroundColor: "#faf9f6", color: "#292723" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders the embedded PNG directly. */}
        <img src={logoSrc} alt="" width={104} height={104} />
        <div style={{ fontSize: 94, fontWeight: 700 }}>Canvasly</div>
      </div>
      <div style={{ fontSize: 42 }}>Draw, plan, and share ideas together.</div>
    </div>,
    size,
  );
}
