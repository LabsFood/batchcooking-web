/* ─────────────────────────────────────────────────────────────────────────────
   Les pages villes côté serveur : les trois zones écrites dans `villes.ts`,
   plus une page par ville où vit un batch cooker hors zone (`GET /city-pages`).
   ───────────────────────────────────────────────────────────────────────────── */

import 'server-only'
import { publicGet } from '@/lib/api/server'
import { SLUG_VILLE, villeHorsZone, villeParSlug, type Ville } from '@/lib/villes'

export interface CityPages {
  data: { slug: string; name: string; zone: boolean; chefCount: number }[]
  /** L'adresse de chaque vitrine, pour le sitemap. */
  showcases: { slug: string; citySlug: string }[]
}

export const lireCityPages = () => publicGet<CityPages>('/city-pages')

/**
 * La page ville d'un slug. Une ville hors zone n'existe que si un batch cooker
 * y vit ; si l'API ne répond pas, on la rend quand même, nommée d'après le
 * slug, plutôt que de répondre 404 à un moteur pour une panne passagère.
 */
export async function villeDuSlug(slug: string): Promise<Ville | null> {
  const ecrite = villeParSlug(slug)
  if (ecrite) return ecrite
  if (!SLUG_VILLE.test(slug)) return null
  const pages = await lireCityPages()
  if (pages === undefined) return villeHorsZone(slug)
  const page = pages?.data.find((p) => p.slug === slug && !p.zone && p.chefCount > 0)
  return page ? villeHorsZone(slug, page.name) : null
}
