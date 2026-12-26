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
  const upper = first.toLocaleUpperCase("pt-BR")
  const lower = first.toLocaleLowerCase("pt-BR")
  if (first !== upper && first !== lower) return first
  return lower
    .split("-")
    .map((part) => part.charAt(0).toLocaleUpperCase("pt-BR") + part.slice(1))
    .join("-")
}
