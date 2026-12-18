/**
 * A20: barbeiro de demonstração. Mora só em /exemplo, nunca grava nem envia
 * nada. Troque por variável de ambiente se o slug de exemplo mudar.
 */
export const DEMO_SLUG = process.env.DEMO_SLUG || "renato-cortes"

export function isDemoSlug(slug: string | null | undefined) {
  return Boolean(slug) && slug === DEMO_SLUG
}
