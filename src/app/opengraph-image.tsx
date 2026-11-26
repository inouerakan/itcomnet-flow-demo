import { ImageResponse } from "next/og";
import { ui } from "@/content/navigation";
import { company } from "@/lib/content";
import { colorTokens } from "@/lib/tokens";

export const alt = `${company.brand} — ${company.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Gambar Open Graph default untuk semua halaman (teks dari company.json, warna dari token). */
export default function OpenGraphImage() {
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
          background: colorTokens.paper,
          color: colorTokens.ink,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, color: colorTokens.charcoal }}>
          {company.legalName}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }}>
            {company.tagline}
          </div>
          <div style={{ display: "flex", width: 128, height: 8, marginTop: 40, background: colorTokens.orange }} />
          <div style={{ display: "flex", marginTop: 32, fontSize: 36, color: colorTokens.charcoal }}>
            {`${company.brand} · ${ui.since} ${company.established}`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
