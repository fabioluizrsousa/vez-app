import { ImageResponse } from "next/og"

// A07: arte padrão das prévias de link, na identidade Copper & Grafite.
// Não é captura de tela. Vale para todas as páginas que não definem imagem.
export const alt = "Vez — agenda online para barbeiro"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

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
          background: "#1a1714",
          color: "#f6f1e7",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 120, fontWeight: 900, letterSpacing: -4 }}>
          v<span style={{ color: "#c17a3f" }}>e</span>z
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, textTransform: "uppercase" }}>
            Sua agenda sem bagunça de WhatsApp
          </div>
          <div style={{ fontSize: 32, marginTop: 20, color: "#d8cfbd" }}>
            Agenda online para barbeiro autônomo. O cliente marca pelo link.
          </div>
        </div>
      </div>
    ),
    size,
  )
}
