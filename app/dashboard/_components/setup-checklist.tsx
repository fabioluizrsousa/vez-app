import Link from "next/link"
import CopyLinkButton from "./copy-link-button"

export interface SetupState {
  hasProfile: boolean
  hasServices: boolean
  hasAvailability: boolean
  publicUrl: string | null
}

/**
 * A10: enquanto faltar serviço ou horário, a página pública não recebe
 * agendamento. O cartão diz isso no topo da Agenda e leva a cada passo.
 * Lista em texto com ✓, sem barra de progresso.
 */
export default function SetupChecklist({ state }: { state: SetupState }) {
  const ready = state.hasProfile && state.hasServices && state.hasAvailability
  if (ready) return null

  const steps = [
    { done: state.hasProfile, label: "Dados do negócio", href: "/dashboard/negocio", action: "Completar dados" },
    { done: state.hasServices, label: "Serviços com preço e duração", href: "/dashboard/servicos", action: "Cadastrar serviços" },
    { done: state.hasAvailability, label: "Horários de atendimento", href: "/dashboard/negocio", action: "Definir horários" },
  ]

  return (
    <section
      aria-labelledby="setup-title"
      className="bg-card mb-5 rounded-xl border border-[var(--vz-controle-borda)] p-4 sm:p-5"
    >
      <h2 id="setup-title" className="font-sans text-base font-semibold normal-case tracking-normal">
        Sua página ainda não recebe agendamentos
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        {(() => {
          const n = steps.filter((s) => !s.done).length
          return n === 1 ? "Falta 1 passo." : `Faltam ${n} passos.`
        })()}{" "}
        Depois é só copiar o link e mandar para os clientes.
      </p>
      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((step) => (
          <li key={step.label} className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <span aria-hidden className="mr-2 inline-block w-4 font-semibold">
                {step.done ? "✓" : "·"}
              </span>
              {step.label}
              <span className="sr-only">{step.done ? " (feito)" : " (falta)"}</span>
            </span>
            {!step.done && (
              <Link
                href={step.href}
                className="bg-action hover:bg-action-hover inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold text-white"
              >
                {step.action}
              </Link>
            )}
          </li>
        ))}
        <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            <span aria-hidden className="mr-2 inline-block w-4 font-semibold">·</span>
            Copiar o link e colocar na bio do Instagram e no WhatsApp
          </span>
          {state.publicUrl && <CopyLinkButton url={state.publicUrl} />}
        </li>
      </ol>
    </section>
  )
}
