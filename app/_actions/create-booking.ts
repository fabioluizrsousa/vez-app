"use server"

import { isDemoSlug } from "../_lib/demo"
import { createBookingSchema, INVALID_INPUT } from "../_lib/validation"
import { db } from "../_lib/prisma"
import { notify } from "../_lib/notifications"
import { toWhatsAppE164BR } from "../_lib/phone"
import { computeSlotsForDate } from "../_lib/get-slots-for-date"
import { headers } from "next/headers"
import {
  checkIpLimit,
  checkPhoneLimit,
  checkProfessionalBurst,
  validateName,
  validateWindow,
} from "../_lib/booking-guard"

interface CreateBookingInput {
  professionalId: string
  serviceId: string
  dateISO: string // data + hora já combinadas, ex: 2026-09-03T14:30:00
  clientName: string
  clientPhone: string
  /** Campo isca: invisível para pessoas; robôs costumam preencher. */
  website?: string
}

class BookingRejected extends Error {}

export async function createBooking(input: CreateBookingInput) {
  if (!createBookingSchema.safeParse(input).success) {
    return { ...INVALID_INPUT, code: "INVALID" as const }
  }
  const { professionalId, serviceId, dateISO, clientName, clientPhone } = input

  if (!clientName.trim() || !clientPhone.trim()) {
    return { ok: false as const, error: "Preencha nome e WhatsApp." }
  }

  // A20: o barbeiro de demonstração nunca recebe agendamento de verdade.
  const owner = await db.user.findUnique({
    where: { id: professionalId },
    select: { slug: true },
  })
  if (!owner || isDemoSlug(owner.slug)) {
    return { ok: false as const, error: "Esta página é só um exemplo.", code: "INVALID" as const }
  }

  // A06: travas contra abuso, todas no servidor.
  if (input.website?.trim()) {
    return { ok: false as const, error: "Não foi possível agendar. Tente de novo." }
  }
  const headerList = await headers()
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip") ||
    null
  const nameCheck = validateName(clientName)
  if (!nameCheck.ok) return { ok: false as const, error: nameCheck.error, code: nameCheck.code }
  const ipCheck = checkIpLimit(ip)
  if (!ipCheck.ok) return { ok: false as const, error: ipCheck.error, code: ipCheck.code }

  const clientE164 = toWhatsAppE164BR(clientPhone)
  if (!clientE164) {
    return {
      ok: false as const,
      error: "Informe um WhatsApp válido com DDD.",
    }
  }

  const scheduledAt = new Date(dateISO)
  const windowCheck = validateWindow(scheduledAt)
  if (!windowCheck.ok) return { ok: false as const, error: windowCheck.error, code: windowCheck.code }

  for (const check of [
    await checkPhoneLimit(db, professionalId, clientPhone),
    await checkProfessionalBurst(db, professionalId),
  ]) {
    if (!check.ok) return { ok: false as const, error: check.error, code: check.code }
  }

  const hh = String(scheduledAt.getHours()).padStart(2, "0")
  const mm = String(scheduledAt.getMinutes()).padStart(2, "0")

  let booking
  try {
    booking = await db.$transaction(
      async (tx) => {
        const { service, slots } = await computeSlotsForDate(
          tx,
          professionalId,
          serviceId,
          dateISO,
        )

        if (!service) {
          throw new BookingRejected("Serviço não encontrado ou indisponível.")
        }
        if (!slots.includes(`${hh}:${mm}`)) {
          throw new BookingRejected(
            "Esse horário acabou de ser preenchido. Escolha outro.",
            { cause: "TAKEN" },
          )
        }

        return tx.booking.create({
          data: {
            professionalId,
            serviceId,
            scheduledAt,
            clientName: clientName.trim(),
            clientPhone: clientPhone.trim(),
            durationMinutes: service.durationMinutes,
            price: service.price,
          },
          include: { service: true, professional: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  } catch (error) {
    if (error instanceof BookingRejected) {
      return {
        ok: false as const,
        error: error.message,
        code: error.cause === "TAKEN" ? ("TAKEN" as const) : undefined,
      }
    }
    console.error("Falha ao criar agendamento:", error)
    return {
      ok: false as const,
      error: "Esse horário acabou de ser preenchido. Escolha outro.",
      code: "TAKEN" as const,
    }
  }

  // Fase 1: confirmação ao cliente e aviso ao barbeiro, com registro e limite.
  await Promise.all([notify("CONFIRMATION", booking.id), notify("PRO_NEW_BOOKING", booking.id)])

  return { ok: true as const, bookingId: booking.id }
}
