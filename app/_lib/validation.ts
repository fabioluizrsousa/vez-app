import { z } from "zod"

/**
 * A19: formatos aceitos pelas server actions. Server action é um endpoint
 * público: qualquer um chama com qualquer coisa, então tudo passa por aqui
 * antes de tocar no banco.
 */
export const idSchema = z.string().min(1).max(64)
export const tokenSchema = z.string().min(8).max(64)
/** Hora local "2026-09-03T14:30" ou "2026-09-03T14:30:00". */
export const localISOSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d{3})?$/)

export const createBookingSchema = z.object({
  professionalId: idSchema,
  serviceId: idSchema,
  dateISO: localISOSchema,
  clientName: z.string().max(60),
  clientPhone: z.string().max(30),
  website: z.string().max(200).optional(),
})

export const professionalBookingSchema = z.object({
  serviceId: idSchema,
  dateISO: localISOSchema,
  clientName: z.string().min(1).max(60),
  clientPhone: z.string().min(1).max(30),
  sendConfirmation: z.boolean().optional(),
})

export const rescheduleSchema = z.object({ bookingId: idSchema, dateISO: localISOSchema })

export const manualBlockSchema = z.object({
  startISO: localISOSchema,
  endISO: localISOSchema,
  reason: z.string().max(120).optional(),
})

export const reviewSchema = z.object({
  token: tokenSchema,
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000),
})

export const businessProfileSchema = z.object({
  businessName: z.string().min(1).max(80),
  phone: z.string().max(30),
  address: z.string().max(200),
  cancellationWindowHours: z.number().int().min(0).max(72),
  googleReviewUrl: z.string().max(500),
  image: z.string().nullable().optional(),
  logoUrl: z.string().nullable().optional(),
})

export const serviceSchema = z.object({
  id: idSchema.optional(),
  name: z.string().min(1).max(60),
  durationMinutes: z.number().int().min(5).max(480),
  price: z.number().min(0).max(100000),
  description: z.string().max(500).optional(),
})

/** Erro padrão quando a entrada não passa no schema. */
export const INVALID_INPUT = {
  ok: false as const,
  error: "Dados inválidos. Recarregue a página e tente de novo.",
}
