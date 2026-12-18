import { addDays, endOfDay } from "date-fns"
import type { PrismaClient } from "@prisma/client"

/**
 * A06: travas contra abuso no agendamento público. Cada agendamento dispara
 * até 2 WhatsApps pagos, então um robô não pode lotar a agenda nem mandar
 * mensagem para qualquer número. Os limites são folgados de propósito:
 * um pai que marca para os filhos e uma operadora que compartilha IP entre
 * muitos clientes não podem ser barrados.
 */
export const BOOKING_WINDOW_DAYS = 14
export const MAX_FUTURE_BOOKINGS_PER_PHONE = 3
// Só agendamentos ativos contam; folga para pico de story (R01 Conversão).
const MAX_PUBLIC_BOOKINGS_PER_PROFESSIONAL_PER_HOUR = 20
const IP_WINDOW_MS = 10 * 60 * 1000
const MAX_ATTEMPTS_PER_IP = 8

export type GuardResult =
  | { ok: true }
  | { ok: false; error: string; code: "INVALID" | "LIMIT" | "BUSY" }

export function validateName(name: string): GuardResult {
  const trimmed = name.trim()
  if (trimmed.length < 2 || trimmed.length > 60) {
    return {
      ok: false,
      code: "INVALID",
      error: "Informe seu nome (de 2 a 60 letras).",
    }
  }
  return { ok: true }
}

export function validateWindow(scheduledAt: Date, now = new Date()): GuardResult {
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt < now) {
    return { ok: false, code: "INVALID", error: "Esse horário já passou. Escolha outro." }
  }
  if (scheduledAt > endOfDay(addDays(now, BOOKING_WINDOW_DAYS - 1))) {
    return {
      ok: false,
      code: "INVALID",
      error: `Dá para agendar só nos próximos ${BOOKING_WINDOW_DAYS} dias.`,
    }
  }
  return { ok: true }
}

const digits = (value: string) => value.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "")

/** Até 3 agendamentos futuros por telefone com o mesmo profissional. */
export async function checkPhoneLimit(
  db: PrismaClient,
  professionalId: string,
  clientPhone: string,
  now = new Date(),
): Promise<GuardResult> {
  const upcoming = await db.booking.findMany({
    where: { professionalId, status: "CONFIRMED", scheduledAt: { gte: now } },
    select: { clientPhone: true },
  })
  const phone = digits(clientPhone)
  const count = upcoming.filter((b) => digits(b.clientPhone) === phone).length
  if (count >= MAX_FUTURE_BOOKINGS_PER_PHONE) {
    return {
      ok: false,
      code: "LIMIT",
      error: `Esse WhatsApp já tem ${MAX_FUTURE_BOOKINGS_PER_PHONE} horários marcados aqui. Para marcar mais, fale direto com o profissional.`,
    }
  }
  return { ok: true }
}

/** Rajada: muitos agendamentos públicos novos para o mesmo profissional em 1h. */
export async function checkProfessionalBurst(
  db: PrismaClient,
  professionalId: string,
  now = new Date(),
): Promise<GuardResult> {
  const recent = await db.booking.count({
    where: {
      professionalId,
      status: "CONFIRMED",
      createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) },
    },
  })
  if (recent >= MAX_PUBLIC_BOOKINGS_PER_PROFESSIONAL_PER_HOUR) {
    return {
      ok: false,
      code: "BUSY",
      error: "Muitos agendamentos agora. Tente de novo em alguns minutos ou fale direto com o profissional.",
    }
  }
  return { ok: true }
}

/**
 * Limite por IP, em memória. Vale por instância do servidor (não é global
 * entre instâncias da Vercel): segura o abuso simples sem exigir tabela nova.
 * Um limite global precisa de armazenamento compartilhado (ver relatório).
 */
const attemptsByIp = new Map<string, number[]>()

export function checkIpLimit(ip: string | null, now = Date.now()): GuardResult {
  if (!ip) return { ok: true }
  const recent = (attemptsByIp.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS)
  recent.push(now)
  attemptsByIp.set(ip, recent)
  if (attemptsByIp.size > 5000) attemptsByIp.clear()
  if (recent.length > MAX_ATTEMPTS_PER_IP) {
    return {
      ok: false,
      code: "BUSY",
      error: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
    }
  }
  return { ok: true }
}
