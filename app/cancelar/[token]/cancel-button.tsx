"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import type { BookingStatus } from "@prisma/client"
import { cancelBookingByToken } from "../../_actions/cancel-booking"
import { Button } from "../../_components/ui/button"

export default function CancelButton({
  token,
  status,
}: {
  token: string
  status: BookingStatus
}) {
  const [isPending, startTransition] = useTransition()
  const [result, setResult] = useState<
    { ok: true; professionalNotified: boolean } | { ok: false; error: string } | null
  >(null)
  const doneRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (result?.ok) doneRef.current?.focus()
  }, [result])

  if (status !== "CONFIRMED") {
    return (
      <p className="text-muted-foreground text-sm">
        Esse agendamento já não está mais ativo.
      </p>
    )
  }

  if (result?.ok) {
    return (
      <p ref={doneRef} tabIndex={-1} role="status" className="text-sm outline-none">
        Agendamento cancelado.{" "}
        {result.professionalNotified
          ? "Avisamos o profissional pelo WhatsApp."
          : "O horário já aparece como cancelado na agenda do profissional."}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {result && !result.ok && (
        <p role="alert" className="text-destructive text-sm">
          {result.error}
        </p>
      )}
      <Button
        variant="outline"
        className="text-destructive h-11 w-full border-[var(--vz-controle-borda)]"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const r = await cancelBookingByToken(token)
            setResult(r)
          })
        }
      >
        {isPending ? "Cancelando…" : "Cancelar agendamento"}
      </Button>
    </div>
  )
}
