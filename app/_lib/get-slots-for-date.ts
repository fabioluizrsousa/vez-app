import { addDays, endOfDay, format, startOfDay } from "date-fns"
import type { Prisma, PrismaClient } from "@prisma/client"
import { getAvailableSlots } from "./slots"
import { bookingDuration } from "./booking-snapshot"

type QueryClient = PrismaClient | Prisma.TransactionClient

export async function computeSlotsForDate(
  client: QueryClient,
  professionalId: string,
  serviceId: string,
  dateISO: string,
  excludeBookingId?: string,
) {
  const date = new Date(dateISO)

  // Com excludeBookingId estamos mexendo num agendamento que já existe
  // (reagendar/desfazer): vale o serviço mesmo pausado (A16) e a duração
  // gravada no próprio agendamento (A14).
  const [service, availability, manualBlocks, bookings, existing] = await Promise.all([
    client.service.findFirst({
      where: excludeBookingId
        ? { id: serviceId, professionalId }
        : { id: serviceId, professionalId, active: true },
    }),
    client.availability.findMany({ where: { professionalId } }),
    client.manualBlock.findMany({
      where: {
        professionalId,
        startAt: { lte: endOfDay(date) },
        endAt: { gte: startOfDay(date) },
      },
    }),
    client.booking.findMany({
      where: {
        professionalId,
        status: "CONFIRMED",
        scheduledAt: { gte: startOfDay(date), lte: endOfDay(date) },
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      },
      include: { service: true },
    }),
    excludeBookingId
      ? client.booking.findUnique({
          where: { id: excludeBookingId },
          include: { service: true },
        })
      : Promise.resolve(null),
  ])

  if (!service) return { service: null, slots: [] as string[] }

  const slots = getAvailableSlots({
    date,
    durationMinutes: existing ? bookingDuration(existing) : service.durationMinutes,
    availability,
    manualBlocks: manualBlocks.map((b) => ({ startAt: b.startAt, endAt: b.endAt })),
    busyIntervals: bookings.map((b) => ({
      startAt: b.scheduledAt,
      endAt: new Date(b.scheduledAt.getTime() + bookingDuration(b) * 60000),
    })),
  })

  return { service, slots }
}

export type DayAvailability = {
  /** "yyyy-MM-ddT00:00:00", hora local, mesmo formato de toLocalISO */
  dateISO: string
  status: "open" | "full" | "closed"
  firstSlot: string | null
}

/**
 * A03: resumo de vários dias numa consulta só (em vez de chamar
 * computeSlotsForDate dia a dia). Usa exatamente o mesmo cálculo de horários
 * (getAvailableSlots), para o "dia com vaga" nunca divergir do que o
 * servidor aceita ao confirmar o agendamento.
 */
export async function computeDaysSummary(
  client: QueryClient,
  professionalId: string,
  serviceId: string,
  startISO: string,
  days: number,
): Promise<DayAvailability[]> {
  const start = startOfDay(new Date(startISO))
  const end = endOfDay(addDays(start, days - 1))

  const [service, availability, manualBlocks, bookings] = await Promise.all([
    client.service.findFirst({
      where: { id: serviceId, professionalId, active: true },
    }),
    client.availability.findMany({ where: { professionalId } }),
    client.manualBlock.findMany({
      where: { professionalId, startAt: { lte: end }, endAt: { gte: start } },
    }),
    client.booking.findMany({
      where: {
        professionalId,
        status: "CONFIRMED",
        scheduledAt: { gte: start, lte: end },
      },
      include: { service: true },
    }),
  ])

  const busy = bookings.map((b) => ({
    startAt: b.scheduledAt,
    endAt: new Date(b.scheduledAt.getTime() + bookingDuration(b) * 60000),
  }))
  const blocks = manualBlocks.map((b) => ({ startAt: b.startAt, endAt: b.endAt }))

  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i)
    const dateISO = `${format(date, "yyyy-MM-dd")}T00:00:00`
    const hasWindow = availability.some(
      (a) => a.weekday === date.getDay() && a.startTime < a.endTime,
    )
    if (!service || !hasWindow) {
      return { dateISO, status: "closed" as const, firstSlot: null }
    }
    const slots = getAvailableSlots({
      date,
      durationMinutes: service.durationMinutes,
      availability,
      manualBlocks: blocks,
      busyIntervals: busy,
    })
    return slots.length > 0
      ? { dateISO, status: "open" as const, firstSlot: slots[0] }
      : { dateISO, status: "full" as const, firstSlot: null }
  })
}
