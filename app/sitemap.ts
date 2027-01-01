import type { MetadataRoute } from 'next'
import { lireCodesEnLigne } from '@/lib/codes.server'
import { SITE_URL } from '@/lib/seo'
import { VILLES } from '@/lib/villes'
import { lireCityPages } from '@/lib/villes.server'

/**
 * Pages publiques indexables. Les espaces connectés, les écrans d'auth et les
 * pages de transit en sont volontairement absents, tout comme les routes qui ne
 * font que rediriger (`/chefs`, `/recettes`, `/avantage-fiscal`,
 * `/reservation`) : une redirection n'a pas d'URL canonique à déclarer.
 *
 * Les pages villes et les vitrines des batch cookers viennent de l'API
 * (`GET /city-pages`), relue toutes les cinq minutes ; si elle ne répond pas,
 * les trois zones restent. Leurs cartes changent chaque semaine : sans date.
 */
/**
 * `updated` : date du dernier changement de contenu de la page, à mettre à
 * jour avec la page. Une même date de build partout, Google l'ignore (audit
 * SEO du 02/12). `/menu` change chaque jour avec les cartes : date du build.
 */
/* Relu toutes les cinq minutes : une nouvelle ville ou vitrine y entre seule. */
export const revalidate = 300

const ROUTES: Array<{
  path: string
  priority: number
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  updated?: string
}> = [
  { path: '/', priority: 1, changeFrequency: 'weekly', updated: '2026-12-02' },
  { path: '/menu', priority: 0.9, changeFrequency: 'daily' },
  { path: '/nos-villes', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/carte-cadeau', priority: 0.7, changeFrequency: 'monthly', updated: '2026-12-23' },
  { path: '/a-propos', priority: 0.7, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/devenir-chef', priority: 0.8, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/faq', priority: 0.7, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/contact', priority: 0.6, changeFrequency: 'yearly', updated: '2026-12-02' },
  { path: '/plan-du-site', priority: 0.3, changeFrequency: 'monthly', updated: '2026-12-28' },
  { path: '/cgu', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/cgv', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/confidentialite', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/mentions-legales', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const build = new Date()
  const [api, codes] = await Promise.all([lireCityPages(), lireCodesEnLigne()])
  const villes = api
    ? api.data.filter((p) => p.zone || p.chefCount > 0).map((p) => p.slug)
    : VILLES.map((v) => v.slug)

  return [
    ...ROUTES.filter(({ path }) => path !== '/carte-cadeau' || codes?.giftCards).map(({ path, priority, changeFrequency, updated }) => ({
      url: new URL(path, SITE_URL).toString(),
      lastModified: updated ? new Date(updated) : build,
      changeFrequency,
      priority,
    })),
    ...villes.map((slug) => ({
      url: new URL(`/menu/${slug}`, SITE_URL).toString(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...(api?.showcases ?? []).map(({ slug, citySlug }) => ({
      url: new URL(`/menu/${citySlug}/${slug}`, SITE_URL).toString(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ]
}
