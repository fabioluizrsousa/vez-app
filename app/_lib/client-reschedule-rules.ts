import { differenceInHours } from "date-fns"

/** Fase 1 (1.6): quantas vezes o cliente pode remarcar o mesmo agendamento pelo link. */
export const MAX_CLIENT_RESCHEDULES = 3

/** Por que este agendamento não pode ser remarcado pelo link (ou null se pode). */
export function clientRescheduleBlocker(booking: {
  status: string
  scheduledAt: Date
  clientRescheduleCount: number
  professional: { cancellationWindowHours: number }
}) {
  if (booking.status !== "CONFIRMED") return "Esse agendamento já não está mais ativo."
  const window = booking.professional.cancellationWindowHours
  if (differenceInHours(booking.scheduledAt, new Date()) < window) {
    return `Dá para remarcar pelo link só até ${window}h antes do horário. Fale direto com o profissional.`
  }
  if (booking.clientRescheduleCount >= MAX_CLIENT_RESCHEDULES) {
    return "Esse horário já foi remarcado várias vezes. Fale direto com o profissional."
  }
  return null
}

/** Faltam menos horas que a antecedência mínima do barbeiro para mexer pelo link. */
export function insideCancelWindow(booking: {
  scheduledAt: Date
  professional: { cancellationWindowHours: number }
}) {
  return differenceInHours(booking.scheduledAt, new Date()) < booking.professional.cancellationWindowHours
}
