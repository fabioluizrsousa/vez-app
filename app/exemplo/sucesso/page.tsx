import type { Metadata } from "next"
import Link from "next/link"
import Logo from "../../_components/logo"
import DemoBanner from "../../_components/demo-banner"

export const metadata: Metadata = {
  title: "Exemplo concluído · Vez",
  robots: { index: false },
}

interface PageProps {
  searchParams: Promise<{ servico?: string; quando?: string }>
}

export default async function ExemploSucessoPage({ searchParams }: PageProps) {
  const params = await searchParams
  // RF0-01: só mostra textos no formato que o próprio exemplo gera, para
  // ninguém montar um link com frase própria no domínio do Vez.
  const servico =
    params.servico && /^[\p{L}\d +&.-]{1,40}$/u.test(params.servico) ? params.servico : undefined
  const quando =
    params.quando && /^[\p{L}-]+, \d{1,2} de \p{L}+ às \d{2}:\d{2}$/u.test(params.quando)
      ? params.quando
      : undefined
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner />
      <main className="mx-auto max-w-md px-5 py-10">
        <Logo href="/" />
        <h1 className="font-display mt-8 text-3xl font-extrabold">Pronto, foi só isso</h1>
        <p className="mt-3 text-base">
          {servico && quando
            ? `Seu cliente acabou de marcar ${servico} para ${quando}, sem mandar mensagem nenhuma.`
            : "Seu cliente acabou de marcar o horário, sem mandar mensagem nenhuma."}
        </p>
        <p className="text-muted-foreground mt-2 text-sm">
          Como é um exemplo, nada foi agendado nem enviado.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/entrar"
            className="bg-action hover:bg-action-hover inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold text-white"
          >
            Criar minha agenda
          </Link>
          <Link
            href="/exemplo"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--vz-controle-borda)] px-5 font-semibold"
          >
            Ver o exemplo de novo
          </Link>
        </div>
      </main>
    </div>
  )
}
