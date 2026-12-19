import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import Link from "next/link"
import { getBookingByCancelToken } from "../../_data/get-booking-by-id"
import Logo from "../../_components/logo"
import { clientRescheduleBlocker } from "../../_lib/client-reschedule-rules"
import { waLink } from "../../_lib/whatsapp-link"
import RescheduleClient from "./reschedule-client"

export const metadata: Metadata = {
  title: "Remarcar horário · Vez",
  robots: { index: false },
}

interface PageProps {
  params: Promise<{ token: string }>
}

export default async function RemarcarPage({ params }: PageProps) {
  const { token } = await params
  const booking = await getBookingByCancelToken(token)
  if (!booking) notFound()

  const business = booking.professional.businessName || booking.professional.name || "o profissional"
  const blocker = clientRescheduleBlocker(booking)
  const contact = booking.professional.phone
    ? waLink(booking.professional.phone, `Olá! Preciso remarcar meu horário de ${booking.service.name}.`)
    : null

  return (
    <div className="min-h-screen bg-background">
      <header className="border-border flex items-center border-b px-4 py-4">
        <Logo href={null} />
      </header>

      <main className="mx-auto max-w-md pt-8 pb-28">
        <h1 className="font-display px-4 text-xl font-extrabold">Remarcar horário</h1>
        <p className="text-muted-foreground px-4 pt-2 text-sm">
          Seu horário atual: {booking.service.name} com {business},{" "}
          {format(booking.scheduledAt, "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })}.
        </p>

        {blocker ? (
          <div className="mx-4 mt-6 rounded-lg border border-[var(--vz-controle-borda)] p-4 text-sm">
            <p>{blocker}</p>
            {!contact && (
              <p className="text-muted-foreground mt-2">
                Responda à mensagem de confirmação que você recebeu no WhatsApp.
              </p>
            )}
            {contact && (
              <a
                href={contact}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-action hover:bg-action-hover mt-3 inline-flex min-h-11 items-center rounded-md px-4 font-semibold text-white"
              >
                Falar com {business} no WhatsApp
                <span className="sr-only"> (abre o WhatsApp)</span>
              </a>
            )}
          </div>
        ) : (
          <RescheduleClient token={token} currentISO={booking.scheduledAt.toISOString()} />
        )}

        <p className="px-4 pt-6 text-sm">
          <Link
            href={`/cancelar/${token}`}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Voltar para o agendamento
          </Link>
        </p>
      </main>
    </div>
  )
}
