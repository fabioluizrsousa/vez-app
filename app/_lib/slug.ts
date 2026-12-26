export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
}

/**
 * A21: caminhos do próprio Vez que não podem virar link de barbeiro.
 */
export const RESERVED_SLUGS = new Set([
  "api", "dashboard", "entrar", "sair", "login", "logout", "onboarding",
  "exemplo", "cancelar", "avaliar", "sucesso", "agendar", "termos",
  "privacidade", "ajuda", "suporte", "precos", "planos", "admin", "vez", "renato-cortes",
  "_next", "static", "public", "favicon.ico", "robots.txt", "sitemap.xml",
  "opengraph-image", "calendario", "remarcar",
])

/** slugify + nunca vazio + nunca reservado. */
export function safeSlugBase(input: string) {
  const base = slugify(input).replace(/^-+|-+$/g, "").slice(0, 40)
  if (!base) return "barbearia"
  if (RESERVED_SLUGS.has(base)) return `${base}-barbearia`
  return base
}
