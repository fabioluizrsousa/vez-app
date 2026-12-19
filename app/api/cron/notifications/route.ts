import { addHours, subHours, subMinutes } from "date-fns"
import type { Prisma } from "@prisma/client"
import { db } from "../../../_lib/prisma"
import {
  MAX_ATTEMPTS,
  STALE_PENDING_MINUTES,
  notify,
  type NotificationKind,
  type NotifyStatus,
} from "../../../_lib/notifications"

/**
 * Fase 1: agendador dos avisos automáticos. Roda a cada 15 minutos (ver
 * .github/workflows/avisos.yml, e uma vez por dia pela Vercel como reserva) e é
 * seguro rodar de novo: cada aviso sai uma vez por horário (índice único em
 * ReminderLog).
 *
 * - Lembrete da véspera (REMINDER_24H): faltam entre 3 h e 24 h, o horário
 *   foi marcado com mais de 24 h de antecedência, e só entre 8h e 21h.
 * - Lembrete de 2 h (REMINDER_2H): faltam até 2 h, o horário foi marcado com
 *   mais de 3 h de antecedência, e só entre 7h e 22h.
 * - Aviso de cancelamento pelo barbeiro (CANCELED_BY_PRO): espera 2 minutos
 *   depois do cancelamento, para o "Desfazer" do painel valer, e só se o
 *   barbeiro ainda não avisou pelo botão.
 * - Nova tentativa: avisos que falharam ou foram interrompidos nas últimas
 *   24 h, até MAX_ATTEMPTS tentativas.
 */
export const dynamic = "force-dynamic"
export const maxDuration = 60

const CANCEL_GRACE_MINUTES = 2
const PAGE = 100
/** Para antes do limite de 60 s da função; o que sobrar sai na próxima rodada. */
const TIME_BUDGET_MS = 45_000

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return new Response("CRON_SECRET não configurado", { status: 503 })
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 })
  }

  const startedAt = Date.now()
  const outOfTime = () => Date.now() - startedAt > TIME_BUDGET_MS
  const now = new Date()
  const hour = now.getHours() // servidor em America/Sao_Paulo (ver README)
  const tally: Record<string, number> = {}
  const count = (kind: string, status: NotifyStatus) => {
    const key = `${kind}:${status}`
    tally[key] = (tally[key] ?? 0) + 1
  }

  /** Percorre todos os agendamentos da janela, de 100 em 100 (R01). */
  async function eachBooking(
    where: Prisma.BookingWhereInput,
    // eslint-disable-next-line no-unused-vars
    fn: (row: { id: string; scheduledAt: Date; createdAt: Date }) => Promise<void>,
  ) {
    let cursor: string | undefined
    while (!outOfTime()) {
      const page = await db.booking.findMany({
        where,
        select: { id: true, scheduledAt: true, createdAt: true },
        orderBy: { id: "asc" },
        take: PAGE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      })
      for (const b of page) {
        if (outOfTime()) return
        await fn(b)
      }
      if (page.length < PAGE) return
      cursor = page[page.length - 1].id
    }
  }

  // Lembrete da véspera.
  if (hour >= 8 && hour < 21) {
    await eachBooking(
      { status: "CONFIRMED", scheduledAt: { gt: addHours(now, 3), lte: addHours(now, 24) } },
      async (b) => {
        if (b.createdAt > subHours(b.scheduledAt, 24)) return
        count("REMINDER_24H", await notify("REMINDER_24H", b.id))
      },
    )
  }

  // Lembrete de 2 horas (não acorda ninguém de madrugada: F1-04).
  if (hour >= 7 && hour < 22) {
    await eachBooking(
      { status: "CONFIRMED", scheduledAt: { gt: now, lte: addHours(now, 2) } },
      async (b) => {
        if (b.createdAt > subHours(b.scheduledAt, 3)) return
        count("REMINDER_2H", await notify("REMINDER_2H", b.id))
      },
    )
  }

  // Cancelamentos do barbeiro ainda não avisados.
  await eachBooking(
    {
      status: "CANCELED",
      canceledBy: "PROFESSIONAL",
      clientNotifiedAt: null,
      canceledAt: { lte: subMinutes(now, CANCEL_GRACE_MINUTES), gte: subHours(now, 24) },
      scheduledAt: { gt: now },
    },
    async (b) => {
      const status = await notify("CANCELED_BY_PRO", b.id)
      count("CANCELED_BY_PRO", status)
      if (status === "SENT") {
        await db.booking.updateMany({
          where: { id: b.id, clientNotifiedAt: null },
          data: { clientNotifiedAt: new Date() },
        })
      }
    },
  )

  // Novas tentativas (F1-02 / R03): falhas e envios interrompidos.
  if (!outOfTime()) {
    const retry = await db.reminderLog.findMany({
      where: {
        kind: { not: null },
        attempts: { lt: MAX_ATTEMPTS },
        sentAt: { gte: subHours(now, 24) },
        OR: [
          { status: "FAILED" },
          { status: "PENDING", sentAt: { lt: subMinutes(now, STALE_PENDING_MINUTES) } },
        ],
      },
      select: { bookingId: true, kind: true, scheduledFor: true, booking: { select: { scheduledAt: true } } },
      take: PAGE,
    })
    for (const r of retry) {
      if (outOfTime()) break
      // Só tenta de novo se o horário não mudou desde a falha.
      if (r.scheduledFor?.getTime() !== r.booking.scheduledAt.getTime()) continue
      const kind = r.kind as NotificationKind
      const status = await notify(kind, r.bookingId)
      count(`RETRY_${kind}`, status)
      if (status === "STALE") {
        // R2-01: o aviso não vale mais; sai da fila de novas tentativas.
        await db.reminderLog.updateMany({
          where: { bookingId: r.bookingId, kind, scheduledFor: r.scheduledFor, status: { in: ["FAILED", "PENDING"] } },
          data: { status: "OBSOLETE" },
        })
      }
      if (kind === "CANCELED_BY_PRO" && status === "SENT") {
        await db.booking.updateMany({
          where: { id: r.bookingId, clientNotifiedAt: null },
          data: { clientNotifiedAt: new Date() },
        })
      }
    }
  }

  return Response.json({
    at: now.toISOString(),
    ms: Date.now() - startedAt,
    incomplete: outOfTime(),
    results: tally,
  })
}
