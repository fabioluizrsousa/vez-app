import Link from "next/link"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { getBookingByCancelToken } from "../../_data/get-booking-by-id"
import Logo from "../../_components/logo"
import { formatBRL } from "../../_lib/format"
import { clientRescheduleBlocker, insideCancelWindow } from "../../_lib/client-reschedule-rules"
import { waLink } from "../../_lib/whatsapp-link"
import CancelButton from "./cancel-button"

interface PageProps {
  params: Promise<{ token: string }>
}

export default async function CancelarPage({ params }: PageProps) {
  const { token } = await params
  const booking = await getBookingByCancelToken(token)

  if (!booking) notFound()

  const window = booking.professional.cancellationWindowHours
  const active = booking.status === "CONFIRMED"
  const insideWindow = insideCancelWindow(booking)
  const rescheduleBlocker = active ? clientRescheduleBlocker(booking) : null
  const address = booking.professional.address

  return (
    <div className="min-h-screen bg-background">
      <header className="border-border flex items-center border-b px-4 py-4">
        <Logo href={null} />
      </header>

      <div className="mx-auto max-w-sm px-5 py-10">
        <h1 className="font-display mb-5 text-xl font-extrabold">
          Seu agendamento
        </h1>

        <div className="bg-secondary mb-6 flex flex-col gap-1.5 rounded-lg px-3.5 py-3 text-sm">
          <div className="flex justify-between">
            <span>{booking.service.name}</span>
            <span className="font-mono">{formatBRL(booking.service.price)}</span>
          </div>
          <div className="flex justify-between">
            <span>{format(booking.scheduledAt, "EEE, d 'de' MMM.", { locale: ptBR })}</span>
            <span className="font-mono">{format(booking.scheduledAt, "HH:mm")}</span>
          </div>
          <div className="text-muted-foreground text-xs">
            Com {booking.professional.businessName || booking.professional.name}
            {address ? ` · ${address}` : ""}
          </div>
        </div>

        {active && (
          <a
            href={`/api/bookings/${booking.id}/calendar`}
            className="mb-6 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
          >
            Adicionar à agenda do celular
          </a>
        )}

        {active && !rescheduleBlocker && (
          <div className="mb-6">
            <Link
              href={`/remarcar/${token}`}
              className="bg-action hover:bg-action-hover inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 font-semibold text-white"
            >
              Remarcar para outro horário
            </Link>
          </div>
        )}

        {active && (rescheduleBlocker || insideWindow) && (
          <div className="mb-6 text-sm">
            <p>
              {insideWindow
                ? `Dá para remarcar ou cancelar pelo link só até ${window}h antes do horário. Fale direto com o profissional.`
                : rescheduleBlocker}
            </p>
            {booking.professional.phone && (
              <a
                href={
                  waLink(
                    booking.professional.phone,
                    `Olá! Sobre meu horário de ${booking.service.name}: preciso mudar.`,
                  ) ?? "#"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="bg-action hover:bg-action-hover mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 font-semibold text-white"
              >
                Falar com o profissional no WhatsApp
                <span className="sr-only"> (abre o WhatsApp)</span>
              </a>
            )}
          </div>
        )}

        {active && !insideWindow && (
          <p className="text-muted-foreground mb-3 text-sm">
            Não vai dar para ir? Dá para cancelar pelo link até {window}h antes do horário.
          </p>
        )}

        {!insideWindow || !active ? <CancelButton token={token} status={booking.status} /> : null}
      </div>
    </div>
  )
}
