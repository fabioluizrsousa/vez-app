"use server"

import { revalidatePath } from "next/cache"
import { db } from "../_lib/prisma"
import { requireProfessional } from "../_lib/current-professional"
import type { BookingStatus } from "@prisma/client"
import { computeSlotsForDate } from "../_lib/get-slots-for-date"
import { toLocalISO } from "../_lib/datetime"

const ALLOWED: BookingStatus[] = ["COMPLETED", "CANCELED", "NO_SHOW"]

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
) {
  const professional = await requireProfessional()

  if (!ALLOWED.includes(status)) {
    return { ok: false as const, error: "Status inválido." }
  }

  const booking = await db.booking.findFirst({
    where: { id: bookingId, professionalId: professional.id },
    select: { id: true, status: true, scheduledAt: true },
  })

  if (!booking) {
    return { ok: false as const, error: "Agendamento não encontrado." }
  }
  if (booking.status !== "CONFIRMED") {
    return { ok: false as const, error: "Esse agendamento já foi encerrado." }
  }
  if ((status === "COMPLETED" || status === "NO_SHOW") && booking.scheduledAt > new Date()) {
    return { ok: false as const, error: "Aguarde o horário do atendimento para encerrar." }
  }

  await db.booking.update({
    where: { id: booking.id },
    data: {
      status,
      canceledAt: status === "CANCELED" ? new Date() : null,
      canceledBy: status === "CANCELED" ? "PROFESSIONAL" : null,
      clientNotifiedAt: null,
    },
  })

  revalidatePath("/dashboard")
  return { ok: true as const }
}

/**
 * A04: desfaz Concluir, Faltou ou Cancelar. Reabrir um cancelamento só
 * acontece se o horário ainda estiver livre, conferido na mesma transação
 * Serializable usada para criar agendamentos (sem corrida entre clientes).
 */
export async function reopenBooking(bookingId: string) {
  const professional = await requireProfessional()

  try {
    await db.$transaction(
      async (tx) => {
        const booking = await tx.booking.findFirst({
          where: { id: bookingId, professionalId: professional.id },
          select: { id: true, status: true, scheduledAt: true, serviceId: true, clientNotifiedAt: true },
        })
        if (!booking) throw new ReopenRejected("Agendamento não encontrado.")
        if (booking.status === "CONFIRMED") return

        if (booking.status === "CANCELED") {
          if (booking.clientNotifiedAt) {
            // R05/F1-01: o cliente já recebeu o aviso de cancelamento; reabrir
            // em silêncio deixaria o horário "fantasma" na agenda.
            throw new ReopenRejected(
              "O cliente já foi avisado do cancelamento. Para manter o horário, faça um novo agendamento e combine com ele.",
            )
          }
          if (booking.scheduledAt <= new Date()) {
            throw new ReopenRejected("Esse horário já passou.")
          }
          const { slots } = await computeSlotsForDate(
            tx,
            professional.id,
            booking.serviceId,
            toLocalISO(booking.scheduledAt),
            booking.id,
          )
          const hhmm = `${String(booking.scheduledAt.getHours()).padStart(2, "0")}:${String(booking.scheduledAt.getMinutes()).padStart(2, "0")}`
          if (!slots.includes(hhmm)) {
            throw new ReopenRejected(
              "Esse horário não está mais livre (outro cliente, bloqueio ou fora do expediente).",
            )
          }
        }

        await tx.booking.update({
          where: { id: booking.id },
          data: { status: "CONFIRMED", canceledAt: null, canceledBy: null, clientNotifiedAt: null },
        })
      },
      { isolationLevel: "Serializable" },
    )
  } catch (error) {
    if (error instanceof ReopenRejected) {
      return { ok: false as const, error: error.message }
    }
    console.error("Falha ao reabrir agendamento:", error)
    return { ok: false as const, error: "Não foi possível desfazer. Tente de novo." }
  }

  revalidatePath("/dashboard")
  return { ok: true as const }
}

class ReopenRejected extends Error {}

/** Marca que o barbeiro abriu o aviso de WhatsApp para o cliente. */
export async function markClientNotified(bookingId: string) {
  const professional = await requireProfessional()
  await db.booking.updateMany({
    where: { id: bookingId, professionalId: professional.id },
    data: { clientNotifiedAt: new Date() },
  })
  revalidatePath("/dashboard")
  return { ok: true as const }
}
