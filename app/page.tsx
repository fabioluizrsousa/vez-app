import Link from "next/link"
import Logo from "./_components/logo"

// A01: primeira tela que explica o produto e leva ao cadastro. Sem preço e
// sem promessa de "grátis" até o modelo de cobrança estar publicado; sem
// "Ver um exemplo" até existir a demonstração que não grava (/exemplo, A20).
const STEPS = [
  {
    title: "Crie sua página",
    text: "Serviços, preços e horários de atendimento. Entra com a conta Google, sem senha nova.",
  },
  {
    title: "Mande o link",
    text: "Na bio do Instagram e no WhatsApp. O cliente escolhe o horário sozinho, a qualquer hora.",
  },
  {
    title: "Só atenda",
    text: "Os horários marcados aparecem no seu painel, sem conversa de “tem horário?”.",
  },
]

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Logo href={null} className="text-2xl" />
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        <section className="grid items-center gap-10 py-10 md:grid-cols-[1.1fr_1fr] md:py-16">
          <div>
            <p className="text-muted-foreground text-sm font-medium">
              Agenda online para barbeiro autônomo
            </p>
            <h1 className="font-display mt-3 text-5xl leading-[0.95] font-black sm:text-6xl">
              Sua agenda sem bagunça de WhatsApp
            </h1>
            <p className="mt-5 max-w-[42ch] text-lg">
              O cliente marca pelo seu link. Você só atende.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/entrar"
                className="bg-action hover:bg-action-hover inline-flex min-h-12 items-center rounded-md px-6 text-base font-bold text-white"
              >
                Criar minha agenda
              </Link>
              <Link
                href="/exemplo"
                className="inline-flex min-h-12 items-center rounded-md border border-[var(--vz-controle-borda)] px-5 text-base font-semibold"
              >
                Ver um exemplo
              </Link>
            </div>
          </div>

          {/* Recorte do produto, desenhado em HTML (não é captura de tela). */}
          <div
            aria-hidden
            className="bg-card mx-auto w-full max-w-sm rounded-2xl border border-[var(--vz-controle-borda)] p-5"
          >
            <p className="font-display text-xl font-extrabold">Barbearia do seu jeito</p>
            <p className="text-muted-foreground mt-1 text-xs">Seu endereço · Seu bairro</p>
            <div className="mt-4 flex flex-col gap-2">
              {[
                ["Corte", "40 min", "R$ 45"],
                ["Barba", "30 min", "R$ 35"],
                ["Corte + barba", "1h10", "R$ 75"],
              ].map(([name, time, price]) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-semibold">{name}</span>
                    <span className="text-muted-foreground ml-2 text-xs">{time}</span>
                  </span>
                  <span className="font-mono">{price}</span>
                </div>
              ))}
            </div>
            <p className="text-muted-foreground mt-4 text-xs">Horários livres · sex, 18</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["09:00", "09:30", "10:30", "14:00", "15:30"].map((slot, i) => (
                <span
                  key={slot}
                  className={
                    i === 2
                      ? "bg-foreground text-background rounded-full px-3 py-1.5 font-mono text-xs"
                      : "rounded-full border border-[var(--vz-controle-borda)] px-3 py-1.5 font-mono text-xs"
                  }
                >
                  {slot}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="como-funciona" className="border-border border-t py-10 md:py-14">
          <h2 id="como-funciona" className="font-display text-3xl font-extrabold">
            Como funciona
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <p className="font-mono text-sm text-muted-foreground">0{i + 1}</p>
                <h3 className="font-display mt-1 text-2xl font-extrabold">{step.title}</h3>
                <p className="mt-2 text-base">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-border flex flex-wrap items-center justify-between gap-4 border-t py-10">
          <p className="font-display text-2xl font-extrabold">Pare de responder “tem horário?”</p>
          <Link
            href="/entrar"
            className="bg-action hover:bg-action-hover inline-flex min-h-12 items-center rounded-md px-6 text-base font-bold text-white"
          >
            Criar minha agenda
          </Link>
        </section>
      </main>

      <footer className="border-border text-muted-foreground mx-auto max-w-5xl border-t px-5 py-6 text-sm">
        Já usa o Vez?{" "}
        <Link href="/entrar" className="text-foreground font-semibold underline underline-offset-4">
          Entrar
        </Link>
        <span className="mx-2" aria-hidden>·</span>
        <Link href="/termos" className="underline underline-offset-4">Termos</Link>
        <span className="mx-2" aria-hidden>·</span>
        <Link href="/privacidade" className="underline underline-offset-4">Privacidade</Link>
      </footer>
    </div>
  )
}
