/**
 * A07: URL pública do Vez para prévias de link (Open Graph). Antes estava
 * fixa em agendavez.com.br, um domínio que hoje mostra o site de outra
 * empresa. Ordem: variável explícita > domínio de produção da Vercel >
 * endereço atual do Vez.
 */
export function getPublicBaseUrl() {
  const explicit = process.env.NEXT_PUBLIC_APP_URL
  if (explicit) return explicit.replace(/\/$/, "")
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (production) return `https://${production}`
  return "https://vez-app.vercel.app"
}
