/* ─────────────────────────────────────────────────────────────────────────────
   Les pages villes côté serveur : les trois zones écrites dans `villes.ts`,
   plus une page par ville où vit un batch cooker hors zone (`GET /city-pages`).
   ───────────────────────────────────────────────────────────────────────────── */

import 'server-only'
import { publicGet } from '@/lib/api/server'
import { SLUG_VILLE, VILLES, villeHorsZone, villeParSlug, type PageVille, type Ville } from '@/lib/villes'

export interface CityPages {
  data: PageVille[]
  /**
   * L'adresse de chaque vitrine, pour le sitemap. Le nom et les pages qui la
   * listent (`cityPages`) sont arrivés le 28/12 : absents d'une API plus ancienne.
   */
  showcases: { slug: string; citySlug: string; displayName?: string; cityPages?: string[] }[]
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

/**
 * Les villes où quelqu'un intervient. Si l'API ne répond pas, les trois zones
 * écrites restent, sans dire combien de batch cookers y vont (`chefCount` 0
 * les ferait disparaître) : `connu` le signale à l'écran.
 */
export async function lireVilles(): Promise<{ pages: PageVille[]; connu: boolean }> {
  const api = await lireCityPages()
  if (api) return { pages: api.data.filter((p) => p.chefCount > 0), connu: true }
  return {
    pages: VILLES.map((v) => ({ slug: v.slug, name: v.nom, zone: true, chefCount: 1 })),
    connu: false,
  }
}

/** Ce qu'une page ville montre des autres : ses batch cookers, et les autres villes. */
export async function autourDeLaVille(slug: string) {
  const api = await lireCityPages()
  const batchCookers = (api?.showcases ?? []).flatMap((s) =>
    s.displayName && (s.cityPages ?? [s.citySlug]).includes(slug)
      ? [{ nom: s.displayName, href: `/menu/${s.citySlug}/${s.slug}` }]
      : [],
  )
  const { pages } = await lireVilles()
  const ailleurs = pages
    .filter((p) => p.slug !== slug)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .map((p) => ({ slug: p.slug, a: (villeParSlug(p.slug) ?? villeHorsZone(p.slug, p.name)).a }))
  return { batchCookers, ailleurs }
}
