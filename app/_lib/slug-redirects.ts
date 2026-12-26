import { redirect } from "next/navigation"

// Links públicos que mudaram de endereço. Só valem quando o link antigo NÃO
// existe mais no banco: enquanto a troca não é feita, a página antiga continua
// abrindo normalmente; depois dela, quem tiver o link antigo (mensagens já
// enviadas, contatos salvos) cai no novo em vez de "não encontrado".
// Não dá para deduzir isso sozinho (ex.: tirar o "-2"), porque o endereço sem
// o sufixo pode ser de outra pessoa.
const RENAMED_SLUGS: Record<string, string> = {
  "fabio-luiz-sousa-2": "fabio-luiz-sousa",
}

/** Se o link foi renomeado, redireciona para o novo (mantendo o resto do caminho). */
export function redirectIfRenamed(slug: string, rest = "") {
  const target = RENAMED_SLUGS[slug]
  if (target) redirect(`/${target}${rest}`)
}
