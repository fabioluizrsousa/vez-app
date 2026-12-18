"use client"

import { useState, useTransition } from "react"
import { markClientNotified } from "../../_actions/update-booking-status"

/**
 * Link para o WhatsApp do cliente que também grava "avisado" (R02 UX):
 * depois do toque, o botão vira "Avisado" e continua dando para reabrir.
 */
export default function NotifyClientLink({
  bookingId,
  href,
  firstName,
  notified,
}: {
  bookingId: string
  href: string
  firstName: string
  notified: boolean
}) {
  const [done, setDone] = useState(notified)
  const [, startTransition] = useTransition()

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        setDone(true)
        startTransition(() => {
          void markClientNotified(bookingId)
        })
      }}
      className="inline-flex min-h-11 items-center rounded-md border border-[var(--vz-controle-borda)] px-3 text-xs font-semibold hover:bg-secondary"
    >
      {done ? `✓ ${firstName} avisado · abrir de novo` : `Avisar ${firstName} no WhatsApp`}
      <span className="sr-only"> (abre o WhatsApp)</span>
    </a>
  )
}
