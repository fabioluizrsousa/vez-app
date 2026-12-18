import Link from "next/link"
import Logo from "./logo"

/** Moldura comum de Termos e Privacidade. */
export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: React.ReactNode
}) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <Logo />
      <h1 className="font-display mt-8 text-3xl font-extrabold">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">Atualizado em {updated}</p>
      <div className="mt-8 flex flex-col gap-4 text-base leading-relaxed [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
      <p className="mt-10 text-sm">
        <Link href="/" className="underline underline-offset-4">Voltar para o início</Link>
      </p>
    </main>
  )
}

export function contactEmail() {
  return process.env.NEXT_PUBLIC_CONTACT_EMAIL || null
}
