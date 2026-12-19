/* ─────────────────────────────────────────────────────────────────────────────
   Les avis de la fiche Google de Lab’s Food, lus avec l'API Google Business
   Profile (accès du propriétaire de la fiche).

   Pourquoi pas la Places API : pour un compte facturé en Europe, Google y
   renvoie la note et le nombre d'avis, mais jamais le texte des avis (constaté
   le 16/12, même sur des lieux très connus). Business Profile donne au
   propriétaire tous ses avis, gratuitement.

   Lu côté serveur seulement : les secrets OAuth ne quittent jamais le serveur.
   Les règles Business Profile permettent de garder le contenu jusqu'à 30 jours
   pour les performances : la route le garde 1 h en mémoire.

   On montre les 5 avis les plus récents, tels que Google les donne : ni filtre,
   ni retouche, aucun retiré (Code de la consommation, L111-7-2 et D111-17).
   ───────────────────────────────────────────────────────────────────────────── */

const TIMEOUT_MS = 8000
/** Cartes en liste : 5 au plus (règle de MajorD). */
export const NOMBRE_AVIS = 5

export type AvisGoogle = {
  id: string
  auteur: { nom: string; photo?: string }
  note?: number
  /** Date de publication (ISO), affichée « décembre 2026 ». */
  publie?: string
  texte?: string
  /** Le texte dans sa langue d'origine, quand Google l'a traduit. */
  original?: string
  traduit: boolean
}

export type FicheGoogle = {
  note?: number
  nombre?: number
  lienTousLesAvis?: string
  lienLaisserUnAvis?: string
  avis: AvisGoogle[]
}

type Config = { clientId: string; clientSecret: string; refreshToken: string; lieu: string; placeId?: string }

function config(): Config | null {
  const clientId = process.env.GBP_CLIENT_ID
  const clientSecret = process.env.GBP_CLIENT_SECRET
  const refreshToken = process.env.GBP_REFRESH_TOKEN
  const lieu = process.env.GBP_LOCATION
  if (!clientId || !clientSecret || !refreshToken || !lieu) return null
  return { clientId, clientSecret, refreshToken, lieu, placeId: process.env.GOOGLE_PLACE_ID }
}

async function jetonDAcces(c: Config): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: c.clientId,
      client_secret: c.clientSecret,
      refresh_token: c.refreshToken,
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`OAuth Google : ${res.status}`)
  return ((await res.json()) as { access_token: string }).access_token
}

type ReponseAvis = {
  averageRating?: number
  totalReviewCount?: number
  reviews?: {
    name?: string
    reviewId?: string
    reviewer?: { displayName?: string; profilePhotoUrl?: string; isAnonymous?: boolean }
    starRating?: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE' | 'STAR_RATING_UNSPECIFIED'
    comment?: string
    createTime?: string
  }[]
}

const ETOILES = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 } as const

/** `null` : pas configuré. Lève une erreur si Google ne répond pas. */
export async function lireFicheGoogle(): Promise<FicheGoogle | null> {
  const c = config()
  if (!c) return null
  const jeton = await jetonDAcces(c)
  // `GBP_LOCATION` : « accounts/123/locations/456 », donné par scripts/gbp-jeton.mjs.
  const res = await fetch(
    `https://mybusiness.googleapis.com/v4/${c.lieu}/reviews?pageSize=${NOMBRE_AVIS}&orderBy=${encodeURIComponent('updateTime desc')}`,
    {
      headers: { Authorization: `Bearer ${jeton}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  )
  if (!res.ok) throw new Error(`Business Profile : ${res.status}`)
  return versFiche((await res.json()) as ReponseAvis, c.placeId)
}

/** Google range une traduction et l'original dans le même texte, balisés. */
export function separerTraduction(brut: string): { texte: string; original?: string } {
  const ORIGINAL = '(Original)'
  const TRADUIT = '(Translated by Google)'
  if (brut.includes(ORIGINAL)) {
    const [avant, apres] = brut.split(ORIGINAL)
    return { texte: avant.replace(TRADUIT, '').trim(), original: apres.trim() }
  }
  if (brut.includes(TRADUIT)) {
    const [avant, apres] = brut.split(TRADUIT)
    return { texte: apres.trim(), original: avant.trim() || undefined }
  }
  return { texte: brut.trim() }
}

function versFiche(r: ReponseAvis, placeId?: string): FicheGoogle {
  return {
    note: r.averageRating,
    nombre: r.totalReviewCount,
    lienTousLesAvis: placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : undefined,
    lienLaisserUnAvis: placeId ? `https://search.google.com/local/writereview?placeid=${placeId}` : undefined,
    avis: (r.reviews ?? []).slice(0, NOMBRE_AVIS).map((a, i) => {
      const { texte, original } = a.comment ? separerTraduction(a.comment) : { texte: undefined, original: undefined }
      const note = a.starRating && a.starRating in ETOILES ? ETOILES[a.starRating as keyof typeof ETOILES] : undefined
      return {
        id: a.reviewId ?? a.name ?? String(i),
        auteur: {
          nom: a.reviewer?.isAnonymous ? 'Utilisateur Google' : (a.reviewer?.displayName ?? 'Utilisateur Google'),
          photo: a.reviewer?.isAnonymous ? undefined : a.reviewer?.profilePhotoUrl,
        },
        note,
        publie: a.createTime,
        texte,
        original,
        traduit: !!original,
      }
    }),
  }
}
