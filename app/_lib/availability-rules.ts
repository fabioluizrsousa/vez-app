export interface WindowInput {
  weekday: number
  startTime: string
  endTime: string
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * A15: um período só vale se o fim vier depois do início, e os períodos do
 * mesmo dia não podem se sobrepor. Devolve a mensagem do primeiro problema
 * por dia (chave = weekday), vazio quando está tudo certo.
 */
export function validateWindows(items: WindowInput[]): Record<number, string> {
  const errors: Record<number, string> = {}
  const byDay = new Map<number, WindowInput[]>()
  for (const item of items) {
    if (!Number.isInteger(item.weekday) || item.weekday < 0 || item.weekday > 6) {
      errors[item.weekday] = "Dia inválido."
      continue
    }
    if (!HHMM.test(item.startTime) || !HHMM.test(item.endTime)) {
      errors[item.weekday] ??= "Preencha início e fim no formato 09:00."
      continue
    }
    if (item.endTime <= item.startTime) {
      errors[item.weekday] ??= `O fim (${item.endTime}) precisa ser depois do início (${item.startTime}).`
      continue
    }
    byDay.set(item.weekday, [...(byDay.get(item.weekday) ?? []), item])
  }
  for (const [day, list] of byDay) {
    const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime))
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].startTime < sorted[i - 1].endTime) {
        errors[day] ??= "Dois períodos do mesmo dia se sobrepõem. Para o almoço, divida o dia: 09:00–12:00 e 13:00–18:00."
      }
    }
  }
  return errors
}
