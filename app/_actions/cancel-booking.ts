"use server"

import { differenceInHours } from "date-fns"
import { tokenSchema } from "../_lib/validation"
import { db } from "../_lib/prisma"
import { notify } from "../_lib/notifications"

export async function cancelBookingByToken(token: string) {
  if (!tokenSchema.safeParse(token).success) {
    return { ok: false as const, error: "Agendamento não encontrado." }
  }
  const booking = await db.booking.findUnique({
    where: { cancelToken: token },
    include: { professional: true },
  })

  if (!booking) {
    return { ok: false as const, error: "Agendamento não encontrado." }
  }
  if (booking.status !== "CONFIRMED") {
    return { ok: false as const, error: "Esse agendamento já não está mais ativo." }
  }

  const hoursUntil = differenceInHours(booking.scheduledAt, new Date())
  if (hoursUntil < booking.professional.cancellationWindowHours) {
    return {
      ok: false as const,
      error: `Esse agendamento só pode ser cancelado até ${booking.professional.cancellationWindowHours}h antes do horário.`,
    }
  }

  await db.booking.update({
    where: { id: booking.id },
    data: { status: "CANCELED", canceledAt: new Date(), canceledBy: "CLIENT" },
  })

  // Fase 1: o barbeiro fica sabendo na hora.
  const status = await notify("PRO_CLIENT_CANCELED", booking.id)

  return { ok: true as const, professionalNotified: status === "SENT" }
}
