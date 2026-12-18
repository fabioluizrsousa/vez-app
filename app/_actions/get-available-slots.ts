"use server"

import { db } from "../_lib/prisma"
import { computeDaysSummary, computeSlotsForDate } from "../_lib/get-slots-for-date"

export async function getSlotsForDate(
  professionalId: string,
  serviceId: string,
  dateISO: string,
) {
  const { slots } = await computeSlotsForDate(db, professionalId, serviceId, dateISO)
  return slots
}

/** A03: quais dos próximos dias têm vaga, numa consulta só. */
export async function getDaysAvailability(
  professionalId: string,
  serviceId: string,
  startISO: string,
  days: number,
) {
  const safeDays = Math.min(Math.max(Math.trunc(days) || 1, 1), 31)
  return computeDaysSummary(db, professionalId, serviceId, startISO, safeDays)
}
