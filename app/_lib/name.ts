/**
 * Primeiro nome do cliente para as mensagens ("Olá, Fabio!").
 *
 * O cliente digita o nome como quiser. Se veio tudo em maiúsculas
 * ("FABIO LUIZ") ou tudo em minúsculas ("fabio"), devolve com só a primeira
 * letra maiúscula. Se já veio misturado ("McLaren", "DJ"... "Ana"), respeita.
 */
export function firstNameOf(fullName: string) {
  const trimmed = fullName.trim()
  const first = trimmed.split(/\s+/)[0] || trimmed
  if (!isSingleCase(first)) return first
  return capitalize(first)
}

/** Partículas que ficam minúsculas no meio do nome ("Ana de Souza"). */
const PARTICLES = new Set(["da", "das", "de", "do", "dos", "e"])

/**
 * Nome completo do cliente para os avisos ao barbeiro ("o cliente Fabio Luiz
 * de Sousa reservou..."). Mesma regra: só ajusta quando o nome veio todo em
 * maiúsculas ou todo em minúsculas; nome já misturado fica como foi digitado.
 */
export function displayNameOf(fullName: string) {
  const trimmed = fullName.trim().replace(/\s+/g, " ")
  if (!isSingleCase(trimmed)) return trimmed
  return trimmed
    .split(" ")
    .map((word, i) => {
      const lower = word.toLocaleLowerCase("pt-BR")
      return i > 0 && PARTICLES.has(lower) ? lower : capitalize(word)
    })
    .join(" ")
}

function isSingleCase(text: string) {
  return text === text.toLocaleUpperCase("pt-BR") || text === text.toLocaleLowerCase("pt-BR")
}

function capitalize(word: string) {
  return word
    .toLocaleLowerCase("pt-BR")
    .split("-")
    .map((part) => part.charAt(0).toLocaleUpperCase("pt-BR") + part.slice(1))
    .join("-")
}
