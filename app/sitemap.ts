import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

/**
 * Pages publiques indexables. Les espaces connectés, les écrans d'auth et les
 * pages de transit en sont volontairement absents, tout comme les routes qui ne
 * font que rediriger (`/chefs`, `/recettes`, `/avantage-fiscal`,
 * `/reservation`) : une redirection n'a pas d'URL canonique à déclarer.
 *
 * Les cartes des batch cookers vivront ici une fois l'API branchée, avec une
 * `lastModified` tirée du backend plutôt que de la date du build.
 */
/**
 * `updated` : date du dernier changement de contenu de la page, à mettre à
 * jour avec la page. Une même date de build partout, Google l'ignore (audit
 * SEO du 02/12). `/menu` change chaque jour avec les cartes : date du build.
 */
const ROUTES: Array<{
  path: string
  priority: number
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  updated?: string
}> = [
  { path: '/', priority: 1, changeFrequency: 'weekly', updated: '2026-12-02' },
  { path: '/menu', priority: 0.9, changeFrequency: 'daily' },
  { path: '/a-propos', priority: 0.7, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/devenir-chef', priority: 0.8, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/faq', priority: 0.7, changeFrequency: 'monthly', updated: '2026-12-02' },
  { path: '/contact', priority: 0.6, changeFrequency: 'yearly', updated: '2026-12-02' },
  { path: '/cgu', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/cgv', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/confidentialite', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
  { path: '/mentions-legales', priority: 0.2, changeFrequency: 'yearly', updated: '2026-11-21' },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const build = new Date()

  return ROUTES.map(({ path, priority, changeFrequency, updated }) => ({
    url: new URL(path, SITE_URL).toString(),
    lastModified: updated ? new Date(updated) : build,
    changeFrequency,
    priority,
  }))
}
