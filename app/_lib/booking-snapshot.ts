import type { Prisma } from "@prisma/client"

type WithSnapshot = {
  durationMinutes: number | null
  price: Prisma.Decimal | number | null
  service: { durationMinutes: number; price: Prisma.Decimal | number }
}

/** Duração gravada no agendamento; cai no serviço só para registros antigos. */
export function bookingDuration(b: WithSnapshot): number {
  return b.durationMinutes ?? b.service.durationMinutes
}

/** Preço gravado no agendamento; cai no serviço só para registros antigos. */
export function bookingPrice(b: WithSnapshot): number {
  return Number(b.price ?? b.service.price)
}

/**
 * Devolve o agendamento com service.price/durationMinutes trocados pelos
 * valores gravados no agendamento, para o resto da tela continuar lendo
 * booking.service.* sem saber da migração.
 */
export function withSnapshot<
  T extends {
    durationMinutes?: number | null
    price?: Prisma.Decimal | number | null
    service: { durationMinutes?: number; price?: Prisma.Decimal | number }
  },
>(b: T): T {
  return {
    ...b,
    service: {
      ...b.service,
      ...(b.service.price !== undefined ? { price: b.price ?? b.service.price } : {}),
      ...(b.service.durationMinutes !== undefined
        ? { durationMinutes: b.durationMinutes ?? b.service.durationMinutes }
        : {}),
    },
  }
}
