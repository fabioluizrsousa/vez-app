import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { toWhatsAppE164BR } from "./phone"

/**
 * Link wa.me com mensagem pronta. Usado enquanto o aviso automático pelo
 * WhatsApp oficial (template aprovado na Meta) não existe para cancelamento
 * e remarcação feitos pelo painel (A04/A05): o barbeiro toca e envia.
 */
export function waLink(phone: string, text: string) {
  const e164 = toWhatsAppE164BR(phone)
  return e164 ? `https://wa.me/${e164.slice(1)}?text=${encodeURIComponent(text)}` : null
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

export function cancelMessage(p: {
  clientName: string
  businessName: string
  serviceName: string
  scheduledAt: Date
}) {
  return `Olá, ${firstName(p.clientName)}! Aqui é ${p.businessName}. Seu horário de ${p.serviceName} em ${format(p.scheduledAt, "EEEE, d/MM 'às' HH:mm", { locale: ptBR })} foi cancelado. Quer marcar outro? Me chama aqui.`
}

export function rescheduleMessage(p: {
  clientName: string
  businessName: string
  serviceName: string
  scheduledAt: Date
}) {
  return `Olá, ${firstName(p.clientName)}! Aqui é ${p.businessName}. Seu horário de ${p.serviceName} mudou para ${format(p.scheduledAt, "EEEE, d/MM 'às' HH:mm", { locale: ptBR })}. Qualquer coisa, me chama aqui.`
}
