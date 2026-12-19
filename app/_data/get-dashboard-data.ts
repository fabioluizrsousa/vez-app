import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  eachDayOfInterval,
  eachWeekOfInterval,
  eachMonthOfInterval,
  format,
} from "date-fns"
import { ptBR } from "date-fns/locale"
import type { BookingStatus } from "@prisma/client"
import { withSnapshot } from "../_lib/booking-snapshot"
import { db } from "../_lib/prisma"
import { MAX_ATTEMPTS, STALE_PENDING_MINUTES } from "../_lib/notifications"

export type DashboardPeriod = "day" | "week" | "month" | "year"
export type DashboardSeriesPoint = { label: string; value: number }

export type DashboardBooking = {
  id: string
  scheduledAt: Date
  clientName: string
  clientPhone: string
  status: BookingStatus
  canceledBy: "CLIENT" | "PROFESSIONAL" | null
  clientNotifiedAt: Date | null
  /** Fase 1: avisos ao cliente que não saíram para o horário atual. */
  messageIssue: string | null
  clientRescheduleCount: number
  service: {
    name: string
    price: { toString(): string }
    durationMinutes: number
  }
}

export type DashboardManualBlock = {
  id: string
  startAt: Date
  endAt: Date
  reason: string | null
}

type KpiValue = { value: number; deltaPct: number | null }
type Kpis = { revenue: KpiValue; count: KpiValue }

type DayDashboardData = {
  period: "day"
  rangeLabel: string
  kpis: Kpis
  sparkline: number[]
  bookings: DashboardBooking[]
  manualBlocks: DashboardManualBlock[]
}

type SeriesDashboardData = {
  period: "week" | "month" | "year"
  rangeLabel: string
  kpis: Kpis
  series: DashboardSeriesPoint[]
}

export type DashboardData = DayDashboardData | SeriesDashboardData

const WEEK_OPTS = { weekStartsOn: 1 as const }

function getRange(period: DashboardPeriod, ref: Date) {
  switch (period) {
    case "day":
      return { start: startOfDay(ref), end: endOfDay(ref) }
    case "week":
      return { start: startOfWeek(ref, WEEK_OPTS), end: endOfWeek(ref, WEEK_OPTS) }
    case "month":
      return { start: startOfMonth(ref), end: endOfMonth(ref) }
    case "year":
      return { start: startOfYear(ref), end: endOfYear(ref) }
  }
}

function getPreviousRef(period: DashboardPeriod, ref: Date) {
  switch (period) {
    case "day": return subDays(ref, 1)
    case "week": return subWeeks(ref, 1)
    case "month": return subMonths(ref, 1)
    case "year": return subYears(ref, 1)
  }
}

function sumRevenue(bookings: { status: BookingStatus; service: { price: unknown } }[]) {
  return bookings
    .filter((b) => b.status === "COMPLETED")
    .reduce((sum, b) => sum + Number(b.service.price), 0)
}

function countActive(bookings: { status: BookingStatus }[]) {
  return bookings.filter((b) => b.status !== "CANCELED").length
}

function deltaPct(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

function stripTrailingDot(s: string) {
  return s.replace(/\.$/, "")
}

function formatRangeLabel(period: DashboardPeriod, ref: Date) {
  if (period === "day") return format(ref, "EEE, d 'de' MMM.", { locale: ptBR })
  if (period === "week") {
    const { start, end } = getRange("week", ref)
    return `${format(start, "d 'de' MMM.", { locale: ptBR })} – ${format(end, "d 'de' MMM.", { locale: ptBR })}`
  }
  if (period === "month") return format(ref, "MMMM 'de' yyyy", { locale: ptBR })
  return format(ref, "yyyy")
}

export async function getDashboardData(
  professionalId: string,
  period: DashboardPeriod,
  referenceDate: Date = new Date(),
): Promise<DashboardData> {
  const { start, end } = getRange(period, referenceDate)
  const prevRef = getPreviousRef(period, referenceDate)
  const { start: prevStart, end: prevEnd } = getRange(period, prevRef)

  const [currentRaw, previousRaw] = await Promise.all([
    db.booking.findMany({
      where: { professionalId, scheduledAt: { gte: start, lte: end } },
      include: {
        service: {
          select: { name: true, price: true, durationMinutes: true },
        },
        reminders: {
          where: { recipient: "CLIENT" },
          select: { kind: true, status: true, scheduledFor: true, attempts: true, sentAt: true },
        },
      },
      orderBy: { scheduledAt: "asc" },
    }),
    db.booking.findMany({
      where: { professionalId, scheduledAt: { gte: prevStart, lte: prevEnd } },
      select: { status: true, price: true, service: { select: { price: true } } },
    }),
  ])
  const currentBookings = currentRaw.map((raw) => {
    const { reminders, ...b } = withSnapshot(raw)
    return { ...b, messageIssue: messageIssueFor(b.status, b.scheduledAt, reminders) }
  })
  const previousBookings = previousRaw.map(withSnapshot)

  const revenue = sumRevenue(currentBookings)
  const count = countActive(currentBookings)
  const previousRevenue = sumRevenue(previousBookings)
  const previousCount = countActive(previousBookings)

  const kpis: Kpis = {
    revenue: { value: revenue, deltaPct: deltaPct(revenue, previousRevenue) },
    count: { value: count, deltaPct: deltaPct(count, previousCount) },
  }

  const rangeLabel = formatRangeLabel(period, referenceDate)

  if (period === "day") {
    const [sparklineRaw, manualBlocks] = await Promise.all([
      db.booking.findMany({
        where: {
          professionalId,
          status: "COMPLETED",
          scheduledAt: { gte: startOfDay(subDays(referenceDate, 6)), lte: end },
        },
        select: { scheduledAt: true, price: true, service: { select: { price: true } } },
      }),
      db.manualBlock.findMany({
        where: {
          professionalId,
          startAt: { lte: end },
          endAt: { gte: start },
        },
        orderBy: { startAt: "asc" },
      }),
    ])
    const sparklineBookings = sparklineRaw.map(withSnapshot)

    const sparklineStart = startOfDay(subDays(referenceDate, 6))
    const days = eachDayOfInterval({ start: sparklineStart, end })
    const sparkline = days.map((day) => {
      const dayStart = startOfDay(day).getTime()
      return sparklineBookings
        .filter((b) => startOfDay(b.scheduledAt).getTime() === dayStart)
        .reduce((sum, b) => sum + Number(b.service.price), 0)
    })

    return { period, rangeLabel, kpis, sparkline, bookings: currentBookings, manualBlocks }
  }

  let buckets: { key: number; label: string }[]
  const weekBucketKey = (d: Date) => startOfDay(d).getTime()
  const monthBucketKey = (d: Date) => startOfWeek(d, WEEK_OPTS).getTime()
  const yearBucketKey = (d: Date) => startOfMonth(d).getTime()

  if (period === "week") {
    buckets = eachDayOfInterval({ start, end }).map((d) => ({
      key: startOfDay(d).getTime(),
      label: stripTrailingDot(format(d, "EEE", { locale: ptBR })),
    }))
  } else if (period === "month") {
    buckets = eachWeekOfInterval({ start, end }, WEEK_OPTS).map((d) => ({
      key: startOfWeek(d, WEEK_OPTS).getTime(),
      label: format(startOfWeek(d, WEEK_OPTS), "d/MM"),
    }))
  } else {
    buckets = eachMonthOfInterval({ start, end }).map((d) => ({
      key: startOfMonth(d).getTime(),
      label: stripTrailingDot(format(d, "MMM", { locale: ptBR })),
    }))
  }

  const bucketKeyOf = period === "week" ? weekBucketKey : period === "month" ? monthBucketKey : yearBucketKey
  const completed = currentBookings.filter((b) => b.status === "COMPLETED")
  const series: DashboardSeriesPoint[] = buckets.map(({ key, label }) => ({
    label,
    value: completed
      .filter((b) => bucketKeyOf(b.scheduledAt) === key)
      .reduce((sum, b) => sum + Number(b.service.price), 0),
  }))

  return { period, rangeLabel, kpis, series }
}

const KIND_LABEL: Record<string, string> = {
  CONFIRMATION: "Confirmação",
  REMINDER_24H: "Lembrete da véspera",
  REMINDER_2H: "Lembrete de 2 h",
  CANCELED_BY_PRO: "Aviso de cancelamento",
  RESCHEDULED_BY_PRO: "Aviso de remarcação",
  RESCHEDULED_BY_CLIENT: "Confirmação da remarcação",
}

/**
 * Fase 1 (1.7): o aviso ao cliente que não saiu para o horário atual. Só
 * conta o que importa para o estado do agendamento (R05): num cancelado, só o
 * aviso de cancelamento; num ativo, todos menos esse.
 */
function messageIssueFor(
  status: BookingStatus,
  scheduledAt: Date,
  reminders: { kind: string | null; status: string; scheduledFor: Date | null; attempts: number; sentAt: Date }[],
) {
  const staleBefore = Date.now() - STALE_PENDING_MINUTES * 60_000
  const relevant = reminders.filter(
    (r) =>
      r.kind &&
      r.scheduledFor?.getTime() === scheduledAt.getTime() &&
      (status === "CANCELED" ? r.kind === "CANCELED_BY_PRO" : r.kind !== "CANCELED_BY_PRO"),
  )
  const failed = relevant.find(
    (r) =>
      r.status === "FAILED" ||
      r.status === "LIMIT" ||
      (r.status === "PENDING" && r.sentAt.getTime() < staleBefore),
  )
  if (!failed) return null
  const label = KIND_LABEL[failed.kind as string] ?? "Aviso"
  if (failed.status === "LIMIT") return `${label} não enviado: limite de mensagens do mês`
  if (failed.attempts < MAX_ATTEMPTS) return `${label} não entregue ainda, tentando de novo`
  return `${label} não entregue`
}
