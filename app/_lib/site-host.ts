import { getPublicBaseUrl } from "./public-url"

/**
 * Host público do app (ex.: "vez-app.vercel.app") para o link que o barbeiro
 * copia. A17: mesma origem de getPublicBaseUrl(), nunca NEXTAUTH_URL, que já
 * apontou para um Preview antigo.
 */
export function getSiteHost() {
  return getPublicBaseUrl().replace(/^https?:\/\//, "")
}
