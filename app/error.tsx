"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import Logo from "./_components/logo"

/** A11: erro inesperado em português, com "Tentar de novo". */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    console.error(error)
    titleRef.current?.focus()
  }, [error])

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <Logo />
      <h1 ref={titleRef} tabIndex={-1} className="font-display mt-8 text-3xl font-extrabold outline-none">Algo deu errado</h1>
      <p className="mt-3 text-base">
        Não foi culpa sua. Tente de novo; se continuar, volte daqui a alguns minutos.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="bg-action hover:bg-action-hover inline-flex min-h-11 items-center rounded-md px-5 font-semibold text-white"
        >
          Tentar de novo
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-md border border-[var(--vz-controle-borda)] px-5 font-semibold"
        >
          Ir para o início
        </Link>
      </div>
    </main>
  )
}
