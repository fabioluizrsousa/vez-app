import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "../_lib/auth"
import Logo from "../_components/logo"
import EntrarButton from "./entrar-button"

export default async function EntrarPage() {
  const session = await getServerSession(authOptions)
  if (session?.user) redirect("/dashboard")

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo href={null} className="text-3xl" />
      <div>
        <h1 className="font-display text-xl font-extrabold">
          Crie sua agenda ou entre
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Use sua conta do Google. Sem senha nova para lembrar.
        </p>
      </div>
      <EntrarButton />
      <p className="text-muted-foreground max-w-xs text-xs">
        Ao continuar, você concorda com os{" "}
        <a href="/termos" className="underline underline-offset-2">Termos de uso</a> e a{" "}
        <a href="/privacidade" className="underline underline-offset-2">Política de privacidade</a>.
      </p>
    </div>
  )
}
