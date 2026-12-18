import type { Metadata } from "next"
import { ProfileView } from "../[slug]/page"
import { DEMO_SLUG } from "../_lib/demo"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Exemplo de página de agendamento · Vez",
  description: "Veja como fica a página que o seu cliente abre para marcar horário.",
  robots: { index: false },
}

export default function ExemploPage() {
  return <ProfileView slug={DEMO_SLUG} demo />
}
