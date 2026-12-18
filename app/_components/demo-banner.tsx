import Link from "next/link"

/** Faixa fixa das páginas /exemplo: deixa claro que nada é de verdade. */
export default function DemoBanner() {
  return (
    <aside
      aria-label="Aviso de página de exemplo"
      className="bg-foreground text-background [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[var(--vz-marfim)]"
    >
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
        <p>
          <strong>Exemplo:</strong> assim fica a sua página. Nada aqui é agendado de verdade.
        </p>
        <Link
          href="/entrar"
          className="bg-action hover:bg-action-hover inline-flex min-h-11 items-center rounded-md px-4 font-semibold text-white"
        >
          Criar a minha
        </Link>
      </div>
    </aside>
  )
}
