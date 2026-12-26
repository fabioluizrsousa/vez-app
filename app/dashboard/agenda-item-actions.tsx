"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { reopenBooking, updateBookingStatus } from "../_actions/update-booking-status"
import { getRescheduleSlots, rescheduleBooking } from "../_actions/professional-bookings"
import { rescheduleMessage, waLink } from "../_lib/whatsapp-link"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../_components/ui/dialog"
import { Button } from "../_components/ui/button"
import { firstNameOf } from "../_lib/name"

const ACTION_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--vz-controle-borda)] px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"

const WA_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--vz-controle-borda)] px-4 text-sm font-semibold hover:bg-secondary"

const UNDO_MS = 8000

export interface AgendaBookingInfo {
  bookingId: string
  clientName: string
  clientPhone: string
  serviceName: string
  scheduledAt: string // ISO
  businessName: string
}

export default function AgendaItemActions({
  canComplete,
  ...info
}: AgendaBookingInfo & { canComplete: boolean }) {
  const { bookingId } = info
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showReschedule, setShowReschedule] = useState(false)
  const [date, setDate] = useState("")
  const [slots, setSlots] = useState<string[]>([])
  const [time, setTime] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [rescheduledTo, setRescheduledTo] = useState<Date | null>(null)
  const [autoNotified, setAutoNotified] = useState(false)

  const [cancelOpen, setCancelOpen] = useState(false)
  const keepButton = useRef<HTMLButtonElement>(null)

  // Sem startTransition: o aviso de "Desfazer" pode ser tocado depois que
  // esta linha já saiu da lista (o atendimento mudou de status).
  async function undoCancel() {
    const result = await reopenBooking(bookingId)
    if (!result.ok) toast.error(result.error)
    else toast.success("Cancelamento desfeito. O horário voltou para a agenda.")
    router.refresh()
  }

  async function undo() {
    const result = await reopenBooking(bookingId)
    if (!result.ok) toast.error(result.error)
    else toast.success("Desfeito. O atendimento voltou para confirmado.")
    router.refresh()
  }

  function finish(status: "COMPLETED" | "NO_SHOW") {
    setError(null)
    startTransition(async () => {
      const result = await updateBookingStatus(bookingId, status)
      if (!result.ok) {
        setError(result.error)
        return
      }
      toast(status === "COMPLETED" ? "Atendimento concluído." : "Marcado como falta.", {
        duration: UNDO_MS,
        action: { label: "Desfazer", onClick: undo },
      })
      router.refresh()
    })
  }

  function confirmCancel() {
    setError(null)
    startTransition(async () => {
      const result = await updateBookingStatus(bookingId, "CANCELED")
      if (!result.ok) {
        setError(result.error)
        setCancelOpen(false)
        return
      }
      // A lista atualiza sozinha: a linha cancelada passa a mostrar
      // "Avisar no WhatsApp" e "Desfazer cancelamento" (ver day-timeline).
      setCancelOpen(false)
      // R01: o Vez não guarda quem cancelou, então "Desfazer" só aparece aqui,
      // logo depois do cancelamento feito pelo próprio barbeiro.
      toast("Horário cancelado. Avise o cliente pelo botão na linha.", {
        duration: UNDO_MS,
        action: { label: "Desfazer", onClick: () => void undoCancel() },
      })
    })
  }


  function loadDate(nextDate: string) {
    setDate(nextDate)
    setTime("")
    setSlots([])
    setError(null)
    if (!nextDate) return
    startTransition(async () => {
      const result = await getRescheduleSlots(bookingId, `${nextDate}T12:00:00`)
      setSlots(result)
    })
  }

  function saveReschedule() {
    if (!date || !time) return
    setError(null)
    startTransition(async () => {
      const dateISO = `${date}T${time}:00`
      const result = await rescheduleBooking({ bookingId, dateISO })
      if (!result.ok) {
        setError(result.error)
        return
      }
      // Não atualiza a lista ainda: se o novo horário for em outro dia, a linha
      // sumiria antes de o barbeiro avisar o cliente. Atualiza ao fechar.
      setRescheduledTo(new Date(dateISO))
      setAutoNotified(result.clientNotified)
      setDate("")
      setTime("")
      setSlots([])
    })
  }

  const scheduledAt = new Date(info.scheduledAt)
  const rescheduleLink = rescheduledTo
    ? waLink(info.clientPhone, rescheduleMessage({ ...info, scheduledAt: rescheduledTo }))
    : null

  return (
    <div className="flex w-full max-w-[380px] flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
        <a href={`/api/bookings/${bookingId}/calendar`} className={ACTION_CLASS}>
          Calendário
        </a>
        <button
          type="button"
          disabled={isPending}
          aria-expanded={showReschedule}
          onClick={() => {
            setShowReschedule((v) => !v)
            setRescheduledTo(null)
          }}
          className={ACTION_CLASS}
        >
          Reagendar
        </button>
        {canComplete && (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={() => finish("COMPLETED")}
              className={ACTION_CLASS}
            >
              Concluir
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => finish("NO_SHOW")}
              className={ACTION_CLASS}
            >
              Faltou
            </button>
          </>
        )}
        {/* Cancelar fica afastado das outras ações para não ser tocado por engano. */}
        <span aria-hidden className="bg-border mx-1 h-6 w-px" />
        <button
          type="button"
          disabled={isPending}
          onClick={() => setCancelOpen(true)}
          className={`${ACTION_CLASS} text-destructive`}
        >
          Cancelar
        </button>
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            keepButton.current?.focus()
          }}
        >
              <DialogHeader>
                <DialogTitle>Cancelar o horário de {info.clientName}?</DialogTitle>
                <DialogDescription>
                  {info.serviceName}, {scheduledAt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} às{" "}
                  {scheduledAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. O horário fica livre para outro cliente.
                </DialogDescription>
              </DialogHeader>
              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              )}
              <DialogFooter className="gap-2">
                <Button
                  ref={keepButton}
                  variant="outline"
                  className="h-11"
                  onClick={() => setCancelOpen(false)}
                >
                  Manter horário
                </Button>
                <Button
                  variant="destructive"
                  className="h-11"
                  disabled={isPending}
                  onClick={confirmCancel}
                >
                  {isPending ? "Cancelando…" : "Cancelar horário"}
                </Button>
              </DialogFooter>
        </DialogContent>
      </Dialog>

      {showReschedule && (
        <div className="bg-secondary w-full rounded-md border p-2 text-left">
          {rescheduledTo ? (
            <div role="status" className="text-sm">
              <p className="font-semibold">
                Novo horário salvo:{" "}
                {rescheduledTo.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}{" "}
                às {rescheduledTo.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.
              </p>
              <p className="text-muted-foreground mt-1">
                {autoNotified
                  ? `✓ Avisamos ${firstNameOf(info.clientName)} pelo WhatsApp.`
                  : `${info.clientName} ainda não sabe da mudança.`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {rescheduleLink && !autoNotified && (
                  <a href={rescheduleLink} target="_blank" rel="noopener noreferrer" className={WA_CLASS}>
                    Avisar {firstNameOf(info.clientName)} no WhatsApp
                    <span className="sr-only"> (abre o WhatsApp)</span>
                  </a>
                )}
                <button
                  type="button"
                  className={ACTION_CLASS}
                  onClick={() => {
                    setShowReschedule(false)
                    setRescheduledTo(null)
                    router.refresh()
                  }}
                >
                  Fechar
                </button>
              </div>
            </div>
          ) : (
            <>
              <label className="text-muted-foreground mb-1 block text-xs">
                Nova data
                <input
                  type="date"
                  value={date}
                  onChange={(e) => loadDate(e.target.value)}
                  className="bg-background mt-1 w-full rounded border border-[var(--vz-controle-borda)] px-2 py-2 text-base"
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Horários livres">
                {isPending && date && (
                  <span className="text-muted-foreground text-xs">Carregando…</span>
                )}
                {slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={time === slot}
                    onClick={() => setTime(slot)}
                    className={`min-h-11 rounded-full border border-[var(--vz-controle-borda)] px-3 font-mono text-xs ${
                      time === slot ? "bg-foreground text-background" : "bg-background"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              {error && (
                <p role="alert" className="text-destructive mt-2 text-xs">
                  {error}
                </p>
              )}
              <Button
                className="mt-2 h-11"
                disabled={isPending || !date || !time}
                onClick={saveReschedule}
              >
                Confirmar novo horário
              </Button>
            </>
          )}
        </div>
      )}
      {!showReschedule && !cancelOpen && error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  )
}

/** A04: "Desfazer" também na própria linha, sem depender do aviso de 8 s. */
export function ReopenBookingButton({ bookingId, label }: { bookingId: string; label: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <button
      type="button"
      disabled={isPending}
      className={ACTION_CLASS}
      onClick={() =>
        startTransition(async () => {
          const result = await reopenBooking(bookingId)
          if (!result.ok) toast.error(result.error)
          router.refresh()
        })
      }
    >
      {label}
    </button>
  )
}
