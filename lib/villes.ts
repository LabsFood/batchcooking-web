/* ─────────────────────────────────────────────────────────────────────────────
   Les pages villes : `/menu/[ville]`.

   Trois zones où des batch cookers interviennent déjà, écrites ici, et une
   page par ville où vit un batch cooker hors de ces zones (`GET /city-pages`),
   au texte générique. La géographie (quelles communes chaque page couvre) vit
   dans l'API, qui reçoit `cityPage=<slug>` et ne renvoie que ses batch cookers.

   Aucun import : le module se lit côté serveur comme côté client.
   ───────────────────────────────────────────────────────────────────────────── */

export interface Ville {
  /** Le chemin sous `/menu` : `batch-cooker-a-montpellier`. */
  slug: string
  /** Les communes ou secteurs servis, à dire en clair sur la page. */
  secteurs: string
  /** « Montpellier », « la Côte d’Azur ». */
  nom: string
  /** La forme qui suit « Batch cooking à domicile » : « à Montpellier ». */
  a: string
  /** Le chapeau de la page, deux phrases. */
  intro: string
  /** Ce qui change pour le paiement, quand quelque chose change. */
  note?: string
  /** Paiement par carte seulement (Monaco) : pas de prix après crédit d'impôt. */
  carteSeulement?: boolean
}

export const VILLES: Ville[] = [
  {
    slug: 'batch-cooker-sur-la-cote-d-azur',
    secteurs: 'Alpes-Maritimes et Var',
    nom: 'Côte d’Azur',
    a: 'sur la Côte d’Azur',
    intro:
      'De Menton à Cannes, et dans l’arrière-pays : un batch cooker vient chez vous et cuisine les repas de la semaine en une session. La moitié du prix vous est rendue en crédit d’impôt.',
  },
  {
    slug: 'batch-cooker-a-monaco',
    secteurs: 'Toute la Principauté',
    nom: 'Monaco',
    a: 'à Monaco',
    intro:
      'Nos batch cookers de la Côte d’Azur se déplacent à Monaco : ils cuisinent chez vous les repas de la semaine, avec vos ustensiles et des produits frais.',
    note: 'À Monaco, la prestation se paie par carte, sans crédit d’impôt français ni avance immédiate.',
    carteSeulement: true,
  },
  {
    slug: 'batch-cooker-a-montpellier',
    secteurs: 'Montpellier et sa métropole',
    nom: 'Montpellier',
    a: 'à Montpellier',
    intro:
      'À Montpellier et autour : un batch cooker vient chez vous et cuisine les repas de la semaine en une session. La moitié du prix vous est rendue en crédit d’impôt.',
  },
]

export function villeParSlug(slug: string): Ville | undefined {
  return VILLES.find((v) => v.slug === slug)
}

/** L'adresse d'une page de ville hors zone : `batch-cooker-a-<ville>`. */
export const SLUG_VILLE = /^batch-cooker-a-[a-z0-9-]{1,100}$/

/**
 * La page d'une ville hors des trois zones, créée avec son premier batch
 * cooker (décision du 02/12). `nom` vient de l'API ; sans elle, du slug.
 */
export function villeHorsZone(slug: string, nom?: string | null): Ville {
  const n =
    nom?.trim() ||
    slug
      .replace(/^batch-cooker-a-/, '')
      .split('-')
      .map((mot) => mot.charAt(0).toUpperCase() + mot.slice(1))
      .join('-')
  return {
    slug,
    secteurs: `${n} et alentours`,
    nom: n,
    a: `à ${n}`,
    intro: `À ${n} et autour : un batch cooker vient chez vous et cuisine les repas de la semaine en une session. La moitié du prix vous est rendue en crédit d’impôt.`,
  }
}

/**
 * Le chemin de la vitrine d'un batch cooker, sous la page de sa ville :
 * `/menu/batch-cooker-a-montpellier/camille-cro`. `citySlug` vient de l'API :
 * une ville hors des trois zones a sa propre page, créée avec son premier
 * batch cooker (décision du 02/12).
 */
export function vitrinePath(chef: { slug?: string | null; citySlug?: string | null }): string | null {
  if (!chef.slug || !chef.citySlug) return null
  return `/menu/${chef.citySlug}/${chef.slug}`
}

/* ── « Nos villes » et « Plan du site » ────────────────────────────────────── */

/** Une ligne de `GET /city-pages`. */
export interface PageVille {
  slug: string
  name: string
  zone: boolean
  chefCount: number
  /* Le secteur, arrivé le 28/12 : absent d'une API plus ancienne. */
  /** `null` : Monaco, qui n'est dans aucune région. */
  regionCode?: string | null
  regionLabel?: string | null
  /** L'un d'eux va dans toute la région : les communes ne sont pas une limite. */
  wholeRegion?: boolean
  /** Les communes déclarées par les batch cookers, jamais devinées d'un rayon. */
  cities?: string[]
  /** Le plus grand rayon autour de la ville de la page. */
  radiusKm?: number | null
}

/**
 * Le dessin de chaque ville (`public/villes/`), et ce qu'il représente. Des
 * monuments anciens seulement : un logo, une mascotte ou une œuvre récente
 * appartient à quelqu'un. Une ville sans dessin prend le visuel neutre.
 */
const DESSINS: Record<string, { fichier: string; sujet: string }> = {
  'batch-cooker-a-bordeaux': { fichier: 'bordeaux', sujet: 'La Grosse Cloche' },
  'batch-cooker-sur-la-cote-d-azur': { fichier: 'cote-d-azur', sujet: 'La baie, l’Estérel et un pointu' },
  'batch-cooker-a-marseille': { fichier: 'marseille', sujet: 'Notre-Dame de la Garde' },
  'batch-cooker-a-monaco': { fichier: 'monaco', sujet: 'Le Rocher et le palais princier' },
  'batch-cooker-a-montpellier': { fichier: 'montpellier', sujet: 'La promenade du Peyrou et l’aqueduc' },
  'batch-cooker-a-strasbourg': { fichier: 'strasbourg', sujet: 'La cathédrale Notre-Dame' },
}

export function dessinDe(slug: string): { src: string; sujet: string | null } {
  const dessin = DESSINS[slug]
  return { src: `/villes/${dessin?.fichier ?? 'neutre'}.svg`, sujet: dessin?.sujet ?? null }
}

/** Les communes que tout le monde situe, citées d'abord quand elles sont servies. */
const COMMUNES_CONNUES: Record<string, string[]> = {
  'batch-cooker-sur-la-cote-d-azur': ['Nice', 'Cannes', 'Antibes', 'Fréjus', 'Saint-Raphaël'],
}

/** Cinq éléments au plus par carte (docs/ui-ux-guidelines.md, § 3). */
const COMMUNES_PAR_CARTE = 5

/** Où vont les batch cookers d'une ville, en deux lignes de carte. */
export function secteurDe(page: PageVille): { titre: string; communes: string; autres: number } {
  const communes = page.cities ?? []
  const seule = communes.length === 0 || (communes.length === 1 && communes[0] === page.name)
  if (page.wholeRegion && page.regionLabel) {
    return { titre: 'Secteur', communes: `${page.name} et toute la région`, autres: 0 }
  }
  if (seule) {
    if (page.radiusKm) {
      return {
        titre: 'Dans la ville et autour',
        communes: `${page.name}, jusqu’à ${page.radiusKm} km`,
        autres: 0,
      }
    }
    return {
      titre: 'Secteur',
      communes: villeParSlug(page.slug)?.secteurs ?? page.name,
      autres: 0,
    }
  }
  const connues = (COMMUNES_CONNUES[page.slug] ?? []).filter((c) => communes.includes(c))
  const rangees = [...connues, ...communes.filter((c) => !connues.includes(c))]
  return {
    titre: 'Communes desservies',
    communes: rangees.slice(0, COMMUNES_PAR_CARTE).join(', '),
    autres: Math.max(0, rangees.length - COMMUNES_PAR_CARTE),
  }
}

const parNom = (a: string, b: string) => a.localeCompare(b, 'fr')

/** Les villes où quelqu'un intervient, par ordre alphabétique. */
export function villesOuvertes(pages: PageVille[]): PageVille[] {
  return pages.filter((p) => p.chefCount > 0).sort((a, b) => parNom(a.name, b.name))
}

/** Au-delà, le plan du site les range par région : une liste à plat ne se lit plus. */
const VILLES_A_PLAT = 12

/**
 * Les villes du plan du site : un seul groupe sans titre tant qu'elles sont peu
 * nombreuses, puis un groupe par région, Monaco à la fin.
 */
export function rangerVilles(pages: PageVille[]): { titre: string | null; villes: PageVille[] }[] {
  const villes = villesOuvertes(pages)
  if (villes.length === 0) return []
  if (villes.length <= VILLES_A_PLAT) return [{ titre: null, villes }]

  const regions = new Map<string, PageVille[]>()
  for (const ville of villes) {
    const titre = ville.regionLabel ?? ''
    regions.set(titre, [...(regions.get(titre) ?? []), ville])
  }
  const horsRegion = regions.get('') ?? []
  regions.delete('')
  return [
    ...[...regions].sort(([a], [b]) => parNom(a, b)).map(([titre, v]) => ({ titre, villes: v })),
    ...(horsRegion.length > 0 ? [{ titre: 'Hors de France', villes: horsRegion }] : []),
  ]
}
