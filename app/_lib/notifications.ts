import { Prisma } from "@prisma/client"
import { format, isToday, isTomorrow, startOfMonth, subMinutes } from "date-fns"
import { ptBR } from "date-fns/locale"
import { firstNameOf } from "./name"
import { db } from "./prisma"
import { toWhatsAppE164BR } from "./phone"
import { getPublicBaseUrl } from "./public-url"
import { sendWhatsAppTemplate } from "./whatsapp"

/**
 * Fase 1: todas as mensagens automáticas do Vez passam por aqui.
 *
 * Cada tipo tem um modelo aprovado na Meta (nome configurável por variável de
 * ambiente) e a ordem das variáveis {{1}}, {{2}}... do texto. Os textos para
 * submeter à Meta estão em docs/whatsapp-modelos.md.
 *
 * Garantias:
 * - cada aviso sai no máximo uma vez por horário de agendamento (índice único
 *   em ReminderLog: bookingId + kind + scheduledFor);
 * - um limite mensal por barbeiro segura o custo (WHATSAPP_MONTHLY_LIMIT);
 * - falha de envio nunca derruba a ação que pediu o aviso.
 */
export type NotificationKind =
  | "CONFIRMATION" // cliente: agendamento confirmado
  | "REMINDER_24H" // cliente: lembrete na véspera
  | "REMINDER_2H" // cliente: lembrete 2 h antes
  | "CANCELED_BY_PRO" // cliente: o barbeiro cancelou
  | "RESCHEDULED_BY_PRO" // cliente: o barbeiro remarcou
  | "RESCHEDULED_BY_CLIENT" // cliente: confirmação do novo horário
  | "PRO_NEW_BOOKING" // barbeiro: novo agendamento
  | "PRO_CLIENT_CANCELED" // barbeiro: o cliente cancelou
  | "PRO_CLIENT_RESCHEDULED" // barbeiro: o cliente remarcou

export type NotifyStatus =
  | "SENT"
  | "FAILED"
  | "SKIPPED"
  | "DUPLICATE"
  | "LIMIT"
  | "NO_PHONE"
  | "STALE" // o agendamento mudou e o aviso não faz mais sentido

/** Cada agendamento gasta até ~4 mensagens (confirmação, 2 lembretes, aviso ao barbeiro). */
const DEFAULT_MONTHLY_LIMIT = 1000
/** Tentativas por aviso: a falha (ou envio interrompido) é tentada de novo pelo agendador. */
export const MAX_ATTEMPTS = 3
/** Um envio PENDING mais velho que isso foi interrompido (processo morreu). */
export const STALE_PENDING_MINUTES = 5

export function monthlyLimit() {
  const raw = Number(process.env.WHATSAPP_MONTHLY_LIMIT)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MONTHLY_LIMIT
}

export function whatsappConfigured() {
  // Simulação só fora da Vercel: Preview usa o mesmo banco da produção e
  // gravaria "SENT" falso, bloqueando o envio de verdade depois.
  if (process.env.WHATSAPP_DRY_RUN === "true" && !process.env.VERCEL) return true
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
}

/** Mensagens enviadas (pagas) pelo barbeiro no mês corrente. */
export async function sentThisMonth(professionalId: string) {
  return db.reminderLog.count({
    where: {
      status: "SENT",
      sentAt: { gte: startOfMonth(new Date()) },
      booking: { professionalId },
    },
  })
}

type BookingForNotify = Prisma.BookingGetPayload<{
  include: { professional: true; service: true }
}>

interface TemplateCall {
  templateName: string
  params: string[]
  urlButtons?: { index: number; suffix: string }[]
}

/**
 * Modelos com botões de link (dez/2026): o link sai num botão ("Ver agenda",
 * "Adicionar ao calendário"...) em vez de endereço escrito no texto. Cada aviso
 * tenta o modelo com botão primeiro e, se a Meta recusar (ex.: ainda não
 * aprovado), cai no modelo antigo com o link no texto.
 */
const BUTTON_TEMPLATES = {
  confirmation: "confirmacao_cliente_botoes",
  reminder: "lembrete_agendamento_botao",
  canceledByPro: "aviso_cancelamento_cliente_botao",
  rescheduled: "aviso_remarcacao_cliente_botao",
  proNewBooking: "novo_agendamento_barbeiro_botoes",
  proClientCanceled: "barbeiro_cliente_cancelou_botao",
  proClientRescheduled: "barbeiro_cliente_remarcou_botao",
} as const

function links(booking: BookingForNotify) {
  const base = getPublicBaseUrl()
  return {
    manage: `${base}/cancelar/${booking.cancelToken}`,
    calendar: `${base}/api/bookings/${booking.id}/calendar`,
    dashboard: `${base}/dashboard`,
    profile: booking.professional.slug ? `${base}/${booking.professional.slug}` : base,
  }
}

function templates(kind: NotificationKind, b: BookingForNotify): TemplateCall[] {
  const business = b.professional.businessName || b.professional.name || "Vez"
  const firstName = firstNameOf(b.clientName)
  const date = format(b.scheduledAt, "EEE d/MM", { locale: ptBR })
  // Lembretes dizem "hoje"/"amanhã" em vez da data (T3).
  const reminderDate = isToday(b.scheduledAt) ? "hoje" : isTomorrow(b.scheduledAt) ? "amanhã" : date
  const time = format(b.scheduledAt, "HH:mm")
  const l = links(b)
  const env = process.env
  const client = b.clientName.trim()
  const manageButton = { index: 0, suffix: b.cancelToken }

  switch (kind) {
    case "CONFIRMATION":
      return [
        {
          templateName: BUTTON_TEMPLATES.confirmation,
          params: [business, date, time],
          urlButtons: [
            { index: 0, suffix: b.id },
            { index: 1, suffix: b.cancelToken },
          ],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_CLIENTE_CANCELAMENTO ?? "confirmacao_agendamento_cliente_cancelamento",
          params: [business, date, time, l.calendar, l.manage],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_CLIENTE ?? "confirmacao_agendamento_cliente",
          params: [business, date, time, l.calendar],
        },
      ]
    case "REMINDER_24H":
    case "REMINDER_2H":
      return [
        {
          templateName: BUTTON_TEMPLATES.reminder,
          params: [firstName, business, reminderDate, time],
          urlButtons: [manageButton],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_LEMBRETE ?? "lembrete_agendamento",
          params: [firstName, business, reminderDate, time, l.manage],
        },
      ]
    case "CANCELED_BY_PRO":
      return [
        // Sem link próprio do barbeiro, o botão não teria para onde ir.
        ...(b.professional.slug
          ? [
              {
                templateName: BUTTON_TEMPLATES.canceledByPro,
                params: [firstName, business, date, time],
                urlButtons: [{ index: 0, suffix: b.professional.slug }],
              },
            ]
          : []),
        {
          templateName: env.WHATSAPP_TEMPLATE_CANCELADO_PELO_BARBEIRO ?? "aviso_cancelamento_cliente",
          params: [firstName, business, date, time, l.profile],
        },
      ]
    case "RESCHEDULED_BY_PRO":
    case "RESCHEDULED_BY_CLIENT":
      return [
        {
          templateName: BUTTON_TEMPLATES.rescheduled,
          params: [firstName, business, date, time],
          urlButtons: [manageButton],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_REMARCADO ?? "aviso_remarcacao_cliente",
          params: [firstName, business, date, time, l.manage],
        },
      ]
    case "PRO_NEW_BOOKING":
      return [
        {
          // Botão 0 "Ver agenda" tem endereço fixo; só o do calendário leva variável.
          templateName: BUTTON_TEMPLATES.proNewBooking,
          params: [client, b.service.name, date, time],
          urlButtons: [{ index: 1, suffix: b.id }],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_BARBEIRO ?? "novo_agendamento_barbeiro",
          params: [b.clientName.trim(), b.service.name, date, time, l.dashboard, l.calendar],
        },
      ]
    case "PRO_CLIENT_CANCELED":
      return [
        {
          templateName: BUTTON_TEMPLATES.proClientCanceled,
          params: [client, b.service.name, date, time],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_BARBEIRO_CANCELOU ?? "barbeiro_cliente_cancelou",
          params: [b.clientName.trim(), b.service.name, date, time, l.dashboard],
        },
      ]
    case "PRO_CLIENT_RESCHEDULED":
      return [
        {
          templateName: BUTTON_TEMPLATES.proClientRescheduled,
          params: [client, b.service.name, date, time],
        },
        {
          templateName: env.WHATSAPP_TEMPLATE_BARBEIRO_REMARCOU ?? "barbeiro_cliente_remarcou",
          params: [b.clientName.trim(), b.service.name, date, time, l.dashboard],
        },
      ]
  }
}

function isProfessionalKind(kind: NotificationKind) {
  return kind.startsWith("PRO_")
}

/** O aviso ainda faz sentido para o estado atual do agendamento? (F1-06) */
function stillRelevant(kind: NotificationKind, b: BookingForNotify) {
  const future = b.scheduledAt > new Date()
  switch (kind) {
    case "CANCELED_BY_PRO":
      return b.status === "CANCELED" && b.canceledBy === "PROFESSIONAL" && !b.clientNotifiedAt && future
    case "PRO_CLIENT_CANCELED":
      return b.status === "CANCELED"
    default:
      return b.status === "CONFIRMED" && future
  }
}

/**
 * Reserva o envio. Devolve o id do registro, ou null se o aviso já saiu ou
 * está saindo agora. Um registro FAILED, ou PENDING interrompido, com menos
 * de MAX_ATTEMPTS tentativas, é retomado (nova tentativa).
 */
async function claim(kind: NotificationKind, b: BookingForNotify, toProfessional: boolean) {
  try {
    const log = await db.reminderLog.create({
      data: {
        bookingId: b.id,
        channel: "WHATSAPP",
        status: "PENDING",
        kind,
        recipient: toProfessional ? "PROFESSIONAL" : "CLIENT",
        scheduledFor: b.scheduledAt,
      },
    })
    return log.id
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error
  }
  const key = { bookingId: b.id, kind, scheduledFor: b.scheduledAt }
  const retaken = await db.reminderLog.updateMany({
    where: {
      ...key,
      attempts: { lt: MAX_ATTEMPTS },
      OR: [
        { status: "FAILED" },
        { status: "PENDING", sentAt: { lt: subMinutes(new Date(), STALE_PENDING_MINUTES) } },
      ],
    },
    data: { status: "PENDING", attempts: { increment: 1 }, sentAt: new Date(), error: null },
  })
  if (retaken.count === 0) return null
  const log = await db.reminderLog.findFirst({ where: key, select: { id: true } })
  return log?.id ?? null
}

/**
 * Manda um aviso. Nunca lança erro: devolve o que aconteceu para quem chamou
 * decidir o que mostrar (ex.: "cliente avisado automaticamente").
 */
export async function notify(kind: NotificationKind, bookingId: string): Promise<NotifyStatus> {
  try {
    if (!whatsappConfigured()) return "SKIPPED"

    const booking = await db.booking.findUnique({
      where: { id: bookingId },
      include: { professional: true, service: true },
    })
    if (!booking) return "SKIPPED"

    if (!stillRelevant(kind, booking)) return "STALE"

    const toProfessional = isProfessionalKind(kind)
    const rawPhone = toProfessional ? booking.professional.phone : booking.clientPhone
    const to = rawPhone ? toWhatsAppE164BR(rawPhone) : null
    if (!to) return "NO_PHONE"

    // Reserva o envio antes de mandar: se outra execução já reservou, para aqui.
    const logId = await claim(kind, booking, toProfessional)
    if (!logId) return "DUPLICATE"

    if ((await sentThisMonth(booking.professionalId)) >= monthlyLimit()) {
      await db.reminderLog.update({
        where: { id: logId },
        data: { status: "LIMIT", error: "Limite mensal de mensagens atingido." },
      })
      return "LIMIT"
    }

    let lastError = ""
    for (const call of templates(kind, booking)) {
      const result = await sendWhatsAppTemplate({ to, ...call })
      if (result.skipped) {
        await db.reminderLog.delete({ where: { id: logId } })
        return "SKIPPED"
      }
      if (result.ok) {
        await db.reminderLog.update({ where: { id: logId }, data: { status: "SENT", sentAt: new Date() } })
        return "SENT"
      }
      lastError = result.error ?? "Erro desconhecido"
    }

    console.error(`Falha no aviso ${kind} (${bookingId}):`, lastError)
    await db.reminderLog.update({
      where: { id: logId },
      data: { status: "FAILED", error: lastError.slice(0, 300) },
    })
    return "FAILED"
  } catch (error) {
    console.error(`Erro inesperado no aviso ${kind} (${bookingId}):`, error)
    return "FAILED"
  }
}
