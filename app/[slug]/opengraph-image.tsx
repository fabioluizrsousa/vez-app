import { ImageResponse } from "next/og"
import { getProfessionalBySlug } from "../_data/get-professional-by-slug"

// A07: prévia do link do barbeiro, com o nome do negócio, na identidade
// Copper & Grafite. Não é captura de tela.
export const alt = "Marque seu horário pelo link"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const professional = await getProfessionalBySlug(slug)
  const name = professional?.businessName || professional?.name || "Vez"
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
            {name}
          </div>
          <div style={{ fontSize: 32, marginTop: 20, color: "#d8cfbd" }}>
            Marque seu horário pelo link, sem esperar resposta no WhatsApp.
          </div>
        </div>
      </div>
    ),
    size,
  )
}
