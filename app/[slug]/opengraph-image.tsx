import { ImageResponse } from "next/og"
import { getProfessionalBySlug } from "../_data/get-professional-by-slug"

// A07: prévia do link do barbeiro, na identidade Copper & Grafite.
// O WhatsApp mostra só um quadrado recortado do MEIO da imagem, então tudo
// que importa (a logo do negócio, ou o nome quando não há logo) fica
// centralizado. A logo é a mesma data URL (JPEG) do campo `logoUrl`.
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
  const logo = professional?.logoUrl?.startsWith("data:image/") ? professional.logoUrl : null

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#1a1714",
          color: "#f6f1e7",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            width={340}
            height={340}
            style={{ width: 340, height: 340, objectFit: "cover", borderRadius: 48 }}
          />
        ) : (
          <div style={{ display: "flex", fontSize: 150, fontWeight: 900, letterSpacing: -4 }}>
            v<span style={{ color: "#c17a3f" }}>e</span>z
          </div>
        )}
        <div
          style={{
            display: "flex",
            marginTop: 32,
            maxWidth: 1000,
            textAlign: "center",
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1.05,
            textTransform: "uppercase",
          }}
        >
          {name}
        </div>
        {logo ? (
          <div
            style={{
              display: "flex",
              position: "absolute",
              right: 48,
              bottom: 36,
              fontSize: 36,
              fontWeight: 900,
              color: "#d8cfbd",
            }}
          >
            v<span style={{ color: "#c17a3f" }}>e</span>z
          </div>
        ) : null}
      </div>
    ),
    size,
  )
}
