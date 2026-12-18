"use server"

import { revalidatePath } from "next/cache"
import { db } from "../_lib/prisma"
import { requireProfessional } from "../_lib/current-professional"

import { validateWindows, type WindowInput } from "../_lib/availability-rules"

export type AvailabilityInput = WindowInput

/** Substitui toda a disponibilidade semanal do profissional pela lista enviada. */
export async function replaceAvailability(items: AvailabilityInput[]) {
  const professional = await requireProfessional()

  if (!Array.isArray(items) || items.length > 50) {
    return { ok: false as const, errors: { [-1]: "Lista de horários inválida." } }
  }
  const errors = validateWindows(items)
  if (Object.keys(errors).length > 0) {
    return { ok: false as const, errors }
  }

  await db.$transaction([
    db.availability.deleteMany({ where: { professionalId: professional.id } }),
    db.availability.createMany({
      data: items.map((item) => ({
        professionalId: professional.id,
        weekday: item.weekday,
        startTime: item.startTime,
        endTime: item.endTime,
      })),
    }),
  ])

  revalidatePath("/dashboard/negocio")
  revalidatePath("/dashboard")
  return { ok: true as const }
}
