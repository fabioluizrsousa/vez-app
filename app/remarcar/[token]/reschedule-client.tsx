"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { addDays, format, isSameDay, startOfDay } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  getClientRescheduleDays,
  getClientRescheduleSlots,
  rescheduleByToken,
} from "../../_actions/client-reschedule"
import { Button } from "../../_components/ui/button"
import { toLocalISO } from "../../_lib/datetime"
import type { DayAvailability } from "../../_lib/get-slots-for-date"
import { cn } from "../../_lib/utils"

const NEXT_DAYS = 14

export default function RescheduleClient({ token, currentISO }: { token: string; currentISO: string }) {
  const days = useMemo(
    () => Array.from({ length: NEXT_DAYS }, (_, i) => startOfDay(addDays(new Date(), i))),
    [],
  )
  const [daysInfo, setDaysInfo] = useState<DayAvailability[] | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [slots, setSlots] = useState<string[] | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [doneAt, setDoneAt] = useState<Date | null>(null)
  const [proNotified, setProNotified] = useState(false)
  const [isPending, startTransition] = useTransition()
  const doneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getClientRescheduleDays(token, toLocalISO(days[0]), NEXT_DAYS)
      .then((info) => {
        setDaysInfo(info)
        // R02: abre já no primeiro dia com vaga, como o agendamento.
        const first = info.find((d) => d.status === "open")
        const day = first ? days.find((d) => toLocalISO(d) === first.dateISO) : undefined
        if (day) selectDate(day)
      })
      .catch(() => setError("Não foi possível carregar os dias. Recarregue a página."))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, days])

  useEffect(() => {
    if (doneAt) doneRef.current?.focus()
  }, [doneAt])

  const statusOf = (day: Date) => daysInfo?.find((d) => d.dateISO === toLocalISO(day))?.status ?? "open"

  function selectDate(day: Date) {
    setSelectedDate(day)
    setTime(null)
    setSlots(null)
    setError(null)
    getClientRescheduleSlots(token, toLocalISO(day))
      .then(setSlots)
      .catch(() => setError("Não foi possível carregar os horários."))
  }

  function confirm() {
    if (!selectedDate || !time) return
    const [h, m] = time.split(":").map(Number)
    const when = new Date(selectedDate)
    when.setHours(h, m, 0, 0)
    startTransition(async () => {
      const result = await rescheduleByToken(token, toLocalISO(when))
      if (!result.ok) {
        setError(result.error)
        if (selectedDate) selectDate(selectedDate)
        return
      }
      setProNotified(result.professionalNotified)
      setDoneAt(when)
    })
  }

  if (doneAt) {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="mx-4 mt-6 rounded-lg border border-[var(--vz-controle-borda)] p-4 outline-none"
      >
        <p className="font-semibold">Pronto, horário remarcado.</p>
        <p className="mt-1 text-sm">
          Novo horário: {format(doneAt, "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })}.{" "}
          {proNotified
            ? "Avisamos o profissional pelo WhatsApp."
            : "O novo horário já aparece na agenda do profissional."}
        </p>
      </div>
    )
  }

  const current = new Date(currentISO)

  return (
    <div>
      <h2 className="px-4 pt-6 text-base font-semibold">Escolha o novo dia e horário</h2>
      {error && (
        <p role="alert" className="text-destructive mx-4 mt-3 text-sm">
          {error}
        </p>
      )}
      <p className="text-muted-foreground px-4 pt-3 pb-2 text-sm" aria-live="polite">
        {selectedDate
          ? format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })
          : daysInfo === null
            ? "Carregando dias…"
            : ""}
      </p>
      <div role="group" aria-label="Dias disponíveis" className="flex gap-2 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {days.map((day) => {
          const status = statusOf(day)
          const unavailable = daysInfo !== null && status !== "open"
          const active = selectedDate !== null && isSameDay(day, selectedDate)
          const label = format(day, "EEEE, d 'de' MMMM", { locale: ptBR })
          return (
            <button
              key={day.toISOString()}
              type="button"
              disabled={unavailable || daysInfo === null}
              aria-pressed={active}
              aria-label={unavailable ? `${label}, ${status === "closed" ? "fechado" : "sem horários"}` : label}
              onClick={() => selectDate(day)}
              className={cn(
                "flex min-h-[60px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border py-2 font-mono text-xs",
                active
                  ? "bg-foreground text-background border-foreground"
                  : unavailable
                    ? "bg-secondary text-muted-foreground border-transparent"
                    : "border-[var(--vz-controle-borda)] bg-background text-foreground",
              )}
            >
              <span className="text-[11px]">{format(day, "EEE", { locale: ptBR }).replace(".", "")}</span>
              <span className="text-sm font-semibold">{format(day, "d")}</span>
              {unavailable && (
                <span aria-hidden className="text-[10px] leading-none">
                  {status === "closed" ? "fechado" : "cheio"}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {selectedDate && (
        <div className="px-4" aria-live="polite">
          <p className="text-muted-foreground pb-2 text-sm">Horários livres</p>
          {slots === null ? (
            <p className="text-muted-foreground text-sm">Carregando horários…</p>
          ) : slots.length === 0 ? (
            <p className="text-sm">Nenhum horário livre nesse dia. Escolha outro.</p>
          ) : (
            <div role="group" aria-label="Horários livres" className="flex flex-wrap gap-2">
              {slots
                .filter((s) => !(isSameDay(selectedDate, current) && s === format(current, "HH:mm")))
                .map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={time === slot}
                    onClick={() => setTime(slot)}
                    className={cn(
                      "min-h-11 rounded-full border px-4 font-mono text-sm",
                      time === slot
                        ? "bg-foreground text-background border-foreground"
                        : "border-[var(--vz-controle-borda)] bg-background",
                    )}
                  >
                    {slot}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      <div className="border-border fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 border-t bg-background px-4 py-4">
        <Button className="h-11 w-full" size="lg" disabled={!time || isPending} onClick={confirm}>
          {isPending ? "Remarcando…" : time ? `Remarcar para ${time}` : "Escolha um horário"}
        </Button>
      </div>
    </div>
  )
}
