/* ─────────────────────────────────────────────────────────────────────────────
   Les thèmes du blog, pour « Plan du site ». Le blog publie lui-même sa liste
   (`/guides/themes.json`) : un thème s'y ajoute avec son premier article, sans
   toucher au site. Les articles, eux, n'y figurent pas : ils seront trop nombreux.
   ───────────────────────────────────────────────────────────────────────────── */

import 'server-only'

export const BLOG_URL = 'https://blog.labsfood.fr/guides/'

export interface ThemeDuBlog {
  nom: string
  url: string
}

const estTheme = (t: unknown): t is ThemeDuBlog => {
  const theme = t as Partial<ThemeDuBlog> | null
  return typeof theme?.nom === 'string' && !!theme.url?.startsWith?.(BLOG_URL)
}

/** Vide si le blog ne répond pas : la page garde « Tous les guides ». */
export async function lireThemes(): Promise<ThemeDuBlog[]> {
  try {
    const res = await fetch(`${BLOG_URL}themes.json`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    })
    const themes: unknown = res.ok ? await res.json() : []
    return Array.isArray(themes) ? themes.filter(estTheme) : []
  } catch {
    return []
  }
}
