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
