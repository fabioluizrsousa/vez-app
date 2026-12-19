"use server"

import { db } from "../_lib/prisma"
import { validateWindow } from "../_lib/booking-guard"
import { computeDaysSummary, computeSlotsForDate } from "../_lib/get-slots-for-date"
import { notify } from "../_lib/notifications"
import { clientRescheduleBlocker } from "../_lib/client-reschedule-rules"
import { localISOSchema, tokenSchema } from "../_lib/validation"

class RescheduleRejected extends Error {}

function hhmm(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

async function findActiveBooking(token: string) {
  if (!tokenSchema.safeParse(token).success) return null
  const booking = await db.booking.findUnique({
    where: { cancelToken: token },
    include: { professional: true },
  })
  return booking?.status === "CONFIRMED" ? booking : null
}

export async function getClientRescheduleDays(token: string, startISO: string, days: number) {
  if (!localISOSchema.safeParse(startISO).success) return []
  const booking = await findActiveBooking(token)
  if (!booking) return []
  const safeDays = Math.min(Math.max(Math.trunc(days) || 1, 1), 31)
  return computeDaysSummary(db, booking.professionalId, booking.serviceId, startISO, safeDays)
}

export async function getClientRescheduleSlots(token: string, dateISO: string) {
  if (!localISOSchema.safeParse(dateISO).success) return [] as string[]
  const booking = await findActiveBooking(token)
  if (!booking) return [] as string[]
  const { slots } = await computeSlotsForDate(
    db,
    booking.professionalId,
    booking.serviceId,
    dateISO,
    booking.id,
  )
  return slots
}

export async function rescheduleByToken(token: string, dateISO: string) {
  if (!tokenSchema.safeParse(token).success || !localISOSchema.safeParse(dateISO).success) {
    return { ok: false as const, error: "Dados inválidos. Recarregue a página e tente de novo." }
  }
  const scheduledAt = new Date(dateISO)
  const windowCheck = validateWindow(scheduledAt)
  if (!windowCheck.ok) return { ok: false as const, error: windowCheck.error }

  let bookingId: string
  try {
    bookingId = await db.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { cancelToken: token },
          include: { professional: true },
        })
        if (!booking) throw new RescheduleRejected("Agendamento não encontrado.")
        const blocker = clientRescheduleBlocker(booking)
        if (blocker) throw new RescheduleRejected(blocker)
        if (booking.scheduledAt.getTime() === scheduledAt.getTime()) {
          throw new RescheduleRejected("Esse já é o seu horário. Escolha outro.")
        }

        const { service, slots } = await computeSlotsForDate(
          tx,
          booking.professionalId,
          booking.serviceId,
          dateISO,
          booking.id,
        )
        if (!service || !slots.includes(hhmm(scheduledAt))) {
          throw new RescheduleRejected("Esse horário acabou de ser preenchido. Escolha outro.")
        }

        await tx.booking.update({
          where: { id: booking.id },
          data: {
            scheduledAt,
            clientNotifiedAt: null,
            clientRescheduleCount: { increment: 1 },
          },
        })
        return booking.id
      },
      { isolationLevel: "Serializable" },
    )
  } catch (error) {
    if (error instanceof RescheduleRejected) return { ok: false as const, error: error.message }
    console.error("Falha na remarcação pelo cliente:", error)
    return { ok: false as const, error: "Não foi possível remarcar. Escolha outro horário." }
  }

  const [, proStatus] = await Promise.all([
    notify("RESCHEDULED_BY_CLIENT", bookingId),
    notify("PRO_CLIENT_RESCHEDULED", bookingId),
  ])

  return {
    ok: true as const,
    scheduledAt: scheduledAt.toISOString(),
    professionalNotified: proStatus === "SENT",
  }
}
