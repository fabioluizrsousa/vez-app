"use server"

import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { isDemoSlug } from "../_lib/demo"
import { getPublicBaseUrl } from "../_lib/public-url"
import { createBookingSchema, INVALID_INPUT } from "../_lib/validation"
import { db } from "../_lib/prisma"
import { computeSlotsForDate } from "../_lib/get-slots-for-date"
import { sendWhatsAppTemplate } from "../_lib/whatsapp"
import { toWhatsAppE164BR } from "../_lib/phone"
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

  try {
    const siteUrl = getPublicBaseUrl() // A17
    const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
    const publicUrl = (
      process.env.NEXT_PUBLIC_APP_URL ??
      (productionHost ? `https://${productionHost}` : siteUrl)
    ).replace(/\/$/, "")
    const calendarUrl = `${publicUrl}/api/bookings/${booking.id}/calendar`
    const cancelUrl = `${publicUrl}/cancelar/${booking.cancelToken}`
    const dashboardUrl = `${siteUrl}/dashboard`
    const dateLabel = format(booking.scheduledAt, "EEE d/MM", { locale: ptBR })
    const timeLabel = format(booking.scheduledAt, "HH:mm")
    const businessName =
      booking.professional.businessName || booking.professional.name || "Vez"

    const barberPhone = booking.professional.phone
      ? toWhatsAppE164BR(booking.professional.phone)
      : null
    if (barberPhone) {
      const result = await sendWhatsAppTemplate({
        to: barberPhone,
        templateName:
          process.env.WHATSAPP_TEMPLATE_BARBEIRO ?? "novo_agendamento_barbeiro",
        params: [
          clientName.trim(),
          booking.service.name,
          dateLabel,
          timeLabel,
          dashboardUrl,
          calendarUrl,
        ],
      })
      if (!result.ok && !result.skipped) {
        console.error("Falha ao notificar barbeiro no WhatsApp:", result.error)
      }
      if (!result.skipped) {
        await db.reminderLog.create({
          data: {
            bookingId: booking.id,
            channel: "WHATSAPP",
            status: result.ok ? "SENT" : "FAILED",
          },
        })
      }
    }

    const cancellationTemplate =
      process.env.WHATSAPP_TEMPLATE_CLIENTE_CANCELAMENTO ??
      "confirmacao_agendamento_cliente_cancelamento"

    let clientResult = await sendWhatsAppTemplate({
      to: clientE164,
      templateName: cancellationTemplate,
      params: [businessName, dateLabel, timeLabel, calendarUrl, cancelUrl],
    })

    if (!clientResult.ok && !clientResult.skipped) {
      console.error(
        "Falha no template com cancelamento; tentando template anterior:",
        clientResult.error,
      )
      clientResult = await sendWhatsAppTemplate({
        to: clientE164,
        templateName:
          process.env.WHATSAPP_TEMPLATE_CLIENTE ??
          "confirmacao_agendamento_cliente",
        params: [businessName, dateLabel, timeLabel, calendarUrl],
      })
    }

    if (!clientResult.ok && !clientResult.skipped) {
      console.error(
        "Falha ao notificar cliente no WhatsApp:",
        clientResult.error,
      )
    }
    if (!clientResult.skipped) {
      await db.reminderLog.create({
        data: {
          bookingId: booking.id,
          channel: "WHATSAPP",
          status: clientResult.ok ? "SENT" : "FAILED",
        },
      })
    }
  } catch (error) {
    console.error("Falha ao enviar aviso de WhatsApp:", error)
  }

  return { ok: true as const, bookingId: booking.id }
}
