import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { TriangleAlert } from "lucide-react"
import type { BookingStatus } from "@prisma/client"
import { formatBRL, formatDuration } from "../../_lib/format"
import StatusPill from "../../_components/status-pill"
import AgendaItemActions, { ReopenBookingButton } from "../agenda-item-actions"
import { cancelMessage, waLink } from "../../_lib/whatsapp-link"
import NotifyClientLink from "./notify-client-link"
import ManualBlockActions from "./manual-block-actions"
import { firstNameOf } from "../../_lib/name"
import type {
  DashboardBooking,
  DashboardManualBlock,
} from "../../_data/get-dashboard-data"

const STATUS_COLOR: Record<BookingStatus, string> = {
  CONFIRMED: "var(--vz-musgo)",
  COMPLETED: "var(--vz-aco)",
  CANCELED: "var(--vz-tijolo)",
  NO_SHOW: "var(--vz-areia-fraca)",
}

type TimelineItem =
  | { kind: "booking"; at: Date; booking: DashboardBooking }
  | { kind: "block"; at: Date; block: DashboardManualBlock }

const REOPEN_LABEL: Partial<Record<BookingStatus, string>> = {
  COMPLETED: "Desfazer concluído",
  NO_SHOW: "Desfazer falta",
  CANCELED: "Desfazer cancelamento",
}

export default function DayTimeline({
  bookings,
  manualBlocks,
  businessName,
  autoNotify = false,
}: {
  bookings: DashboardBooking[]
  manualBlocks: DashboardManualBlock[]
  businessName: string
  /** Fase 1: o WhatsApp automático está ligado. */
  autoNotify?: boolean
}) {
  const now = new Date()
  const items: TimelineItem[] = [
    ...bookings.map((booking) => ({ kind: "booking" as const, at: booking.scheduledAt, booking })),
    ...manualBlocks.map((block) => ({ kind: "block" as const, at: block.startAt, block })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())

  if (items.length === 0) {
    return <p className="text-muted-foreground text-sm">Nenhum agendamento ou bloqueio neste dia.</p>
  }

  return (
    <ol className="flex flex-col">
      {items.map((item, i) => {
        if (item.kind === "block") {
          const { block } = item
          return (
            <li key={`block-${block.id}`} className="relative flex gap-3 pb-4 last:pb-0 sm:pb-5">
              {i < items.length - 1 && <span aria-hidden className="bg-border absolute top-6 bottom-0 left-[47px] w-px" />}
              <span className="text-foreground w-11 shrink-0 pt-2.5 font-mono text-sm font-semibold tabular-nums">
                {format(block.startAt, "HH:mm")}
              </span>
              <span aria-hidden className="border-background mt-2.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-muted-foreground" />
              <div className="bg-secondary flex flex-1 items-start justify-between gap-3 rounded-lg border py-3 pr-3.5 pl-3">
                <div>
                  <p className="text-sm font-semibold">Bloqueado</p>
                  <p className="text-muted-foreground text-xs">
                    {format(block.startAt, "HH:mm")}–{format(block.endAt, "HH:mm")}
                    {block.reason ? ` · ${block.reason}` : ""}
                  </p>
                </div>
                <ManualBlockActions blockId={block.id} />
              </div>
            </li>
          )
        }

        const { booking } = item
        return (
          <li key={booking.id} className="relative flex gap-3 pb-4 last:pb-0 sm:pb-5">
            {i < items.length - 1 && <span aria-hidden className="bg-border absolute top-6 bottom-0 left-[47px] w-px" />}
            <span className="text-foreground w-11 shrink-0 pt-2.5 font-mono text-sm font-semibold tabular-nums">
              {format(booking.scheduledAt, "HH:mm")}
            </span>
            <span
              aria-hidden
              className="border-background mt-2.5 h-2.5 w-2.5 shrink-0 rounded-full border-2"
              style={{ background: STATUS_COLOR[booking.status] }}
            />
            <div
              className="bg-card flex flex-1 flex-col gap-3 rounded-lg border py-3 pr-3.5 pl-3 sm:flex-row sm:items-start sm:justify-between"
              style={{ borderColor: "var(--color-border)", borderLeftColor: STATUS_COLOR[booking.status], borderLeftWidth: 3 }}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{booking.clientName}</p>
                <p className="text-muted-foreground mt-0.5 text-xs">
                  {booking.service.name} · {formatDuration(booking.service.durationMinutes)} · {formatBRL(booking.service.price)}
                </p>
                {booking.status === "CONFIRMED" && booking.clientRescheduleCount > 0 && (
                  <p className="text-muted-foreground mt-1 text-xs">Remarcado pelo cliente</p>
                )}
                {booking.messageIssue && (
                  <p className="text-destructive mt-1 flex items-center gap-1 text-xs font-medium">
                    <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                    {booking.messageIssue}
                  </p>
                )}
                {/* U3: aviso que falhou num horário ativo ganha o atalho manual. */}
                {booking.messageIssue &&
                  booking.status === "CONFIRMED" &&
                  (() => {
                    const href = waLink(
                      booking.clientPhone,
                      `Olá, ${firstNameOf(booking.clientName)}! Seu horário de ${booking.service.name} em ${businessName} está confirmado: ${format(booking.scheduledAt, "EEEE, d/MM 'às' HH:mm", { locale: ptBR })}.`,
                    )
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
                      >
                        Avisar {firstNameOf(booking.clientName)} no WhatsApp
                        <span className="sr-only"> (abre o WhatsApp)</span>
                      </a>
                    ) : null
                  })()}
                {autoNotify &&
                  !booking.messageIssue &&
                  booking.status === "CANCELED" &&
                  booking.canceledBy === "PROFESSIONAL" &&
                  !booking.clientNotifiedAt &&
                  booking.scheduledAt > now && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      O cliente recebe o aviso automático em alguns minutos.
                    </p>
                  )}
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <StatusPill status={booking.status} />
                {booking.status === "CONFIRMED" && (
                  <AgendaItemActions
                    bookingId={booking.id}
                    clientName={booking.clientName}
                    clientPhone={booking.clientPhone}
                    serviceName={booking.service.name}
                    scheduledAt={booking.scheduledAt.toISOString()}
                    businessName={businessName}
                    canComplete={booking.scheduledAt <= now}
                  />
                )}
                {booking.status !== "CONFIRMED" &&
                  (booking.status !== "CANCELED" || booking.scheduledAt > now) && (
                    <div className="flex flex-wrap gap-1.5 sm:justify-end">
                      {booking.status === "CANCELED" && booking.canceledBy === "CLIENT" && (
                        <span className="text-muted-foreground self-center text-xs">
                          Cancelado pelo cliente
                        </span>
                      )}
                      {/* R05: com o aviso automático a caminho, sem botão manual ao lado. */}
                      {booking.status === "CANCELED" &&
                        booking.canceledBy !== "CLIENT" &&
                        (!autoNotify || booking.messageIssue || booking.clientNotifiedAt) &&
                        (() => {
                          const href = waLink(
                            booking.clientPhone,
                            cancelMessage({
                              clientName: booking.clientName,
                              businessName,
                              serviceName: booking.service.name,
                              scheduledAt: booking.scheduledAt,
                            }),
                          )
                          return href ? (
                            <NotifyClientLink
                              bookingId={booking.id}
                              href={href}
                              firstName={firstNameOf(booking.clientName)}
                              notified={Boolean(booking.clientNotifiedAt)}
                            />
                          ) : null
                        })()}
                      {/* Desfazer cancelamento só quando foi o próprio barbeiro que
                          cancelou: cancelamento do cliente não é reaberto sem ele. */}
                      {(booking.status !== "CANCELED" ||
                        (booking.canceledBy === "PROFESSIONAL" && !booking.clientNotifiedAt)) && (
                        <ReopenBookingButton
                          bookingId={booking.id}
                          label={REOPEN_LABEL[booking.status] ?? "Desfazer"}
                        />
                      )}
                    </div>
                  )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
