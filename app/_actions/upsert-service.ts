"use server"

import { revalidatePath } from "next/cache"
import { serviceSchema } from "../_lib/validation"
import { db } from "../_lib/prisma"
import { requireProfessional } from "../_lib/current-professional"

export interface ServiceInput {
  id?: string
  name: string
  durationMinutes: number
  price: number
  description?: string
}

function revalidateServiceViews(slug: string | null) {
  revalidatePath("/dashboard/servicos")
  revalidatePath("/dashboard")
  if (slug) revalidatePath(`/${slug}`)
}

export async function upsertService(input: ServiceInput) {
  const professional = await requireProfessional()
  if (!serviceSchema.safeParse(input).success) {
    return {
      ok: false as const,
      error: "Confira os campos: nome até 60 letras, duração de 5 a 480 min e preço válido.",
    }
  }

  if (!input.name.trim()) {
    return { ok: false as const, error: "Dê um nome ao serviço." }
  }
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    return { ok: false as const, error: "A duração precisa ser maior que zero." }
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false as const, error: "O preço não pode ser negativo." }
  }

  if (input.id) {
    await db.service.updateMany({
      where: { id: input.id, professionalId: professional.id },
      data: {
        name: input.name.trim(),
        durationMinutes: input.durationMinutes,
        price: input.price,
        description: input.description?.trim() || null,
      },
    })
  } else {
    const count = await db.service.count({
      where: { professionalId: professional.id },
    })
    await db.service.create({
      data: {
        professionalId: professional.id,
        name: input.name.trim(),
        durationMinutes: input.durationMinutes,
        price: input.price,
        description: input.description?.trim() || null,
        order: count,
      },
    })
  }

  revalidateServiceViews(professional.slug)
  return { ok: true as const }
}

export async function toggleServiceActive(serviceId: string, active: boolean) {
  const professional = await requireProfessional()

  await db.service.updateMany({
    where: { id: serviceId, professionalId: professional.id },
    data: { active },
  })

  revalidateServiceViews(professional.slug)

  // A16: pausar só some com o serviço da página pública. Os horários já
  // marcados continuam valendo e podem ser reagendados normalmente.
  const futureBookings = active
    ? 0
    : await db.booking.count({
        where: {
          serviceId,
          professionalId: professional.id,
          status: "CONFIRMED",
          scheduledAt: { gte: new Date() },
        },
      })
  return { ok: true as const, futureBookings }
}
