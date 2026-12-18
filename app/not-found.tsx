import Link from "next/link"
import Logo from "./_components/logo"

/** A11: 404 em português, na identidade do Vez. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <Logo />
      <h1 className="font-display mt-8 text-3xl font-extrabold">Página não encontrada</h1>
      <p className="mt-3 text-base">
        O link pode ter sido digitado errado, ou o agendamento já foi cancelado ou concluído.
      </p>
      <p className="text-muted-foreground mt-2 text-sm">
        Se você recebeu este link de um barbeiro, peça para ele mandar de novo.
      </p>
      <Link
        href="/"
        className="bg-action hover:bg-action-hover mt-8 inline-flex min-h-11 w-fit items-center rounded-md px-5 font-semibold text-white"
      >
        Ir para o início
      </Link>
    </main>
  )
}
