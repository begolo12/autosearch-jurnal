import { ImageResponse } from "next/og";

// Kartu OG 1200x630 untuk pratinjau share WhatsApp/Twitter/Discord.
// File-convention ini otomatis menggantikan openGraph.images lama (ikon 512px).

export const alt = "SmartSari by AirEvo, mesin pencari jurnal ilmiah terbuka";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0C0E12",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 88,
              height: 88,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 22,
              backgroundColor: "#1D4ED8",
              color: "#FFFFFF",
              fontSize: 56,
              fontWeight: 700,
            }}
          >
            S
          </div>
          <div
            style={{
              display: "flex",
              color: "#F3F4F6",
              fontSize: 52,
              fontWeight: 700,
            }}
          >
            SmartSari
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 28,
          }}
        >
          <div
            style={{
              display: "flex",
              color: "#FFFFFF",
              fontSize: 68,
              fontWeight: 700,
              lineHeight: 1.15,
              maxWidth: 980,
            }}
          >
            Cari jurnal ilmiah, buku ajar &amp; novel terbuka
          </div>
          <div
            style={{
              display: "flex",
              color: "#9CA3AF",
              fontSize: 36,
              lineHeight: 1.3,
              maxWidth: 940,
            }}
          >
            Baca dalam bahasa Indonesia, pahami poin pentingnya dengan AI,
            ekspor daftar pustaka ke Word. Gratis.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "#9CA3AF",
            fontSize: 30,
          }}
        >
          <div style={{ display: "flex" }}>by AirEvo</div>
          <div style={{ display: "flex", color: "#60A5FA" }}>
            smartsari.my.id
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
