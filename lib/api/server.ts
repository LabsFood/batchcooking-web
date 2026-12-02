/* ─────────────────────────────────────────────────────────────────────────────
   Lecture des routes publiques côté serveur, pour les pages qu'un moteur doit
   lire sans JavaScript (vitrines des batch cookers). Pas de token, cache de
   cinq minutes : une vitrine change rarement d'une minute à l'autre.
   ───────────────────────────────────────────────────────────────────────────── */

import 'server-only'

const BASE_URL = process.env.API_PROXY_TARGET ?? process.env.NEXT_PUBLIC_API_URL ?? ''

/**
 * `null` : la ressource n'existe pas (404). `undefined` : l'API n'a pas
 * répondu ; la page se rend quand même et le navigateur réessaie.
 */
export async function publicGet<T>(path: string): Promise<T | null | undefined> {
  if (!BASE_URL.startsWith('http')) return undefined
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  if (!res) return undefined
  if (res.status === 404) return null
  if (!res.ok) return undefined
  return (await res.json()) as T
}
