import type { Metadata } from "next"
import { AgendarView } from "../../[slug]/agendar/page"
import { DEMO_SLUG } from "../../_lib/demo"

export const metadata: Metadata = {
  title: "Exemplo de agendamento · Vez",
  robots: { index: false },
}

interface PageProps {
  searchParams: Promise<{ servico?: string }>
}

export default async function ExemploAgendarPage({ searchParams }: PageProps) {
  const { servico } = await searchParams
  return <AgendarView slug={DEMO_SLUG} servico={servico} demo />
}
