/* ─────────────────────────────────────────────────────────────────────────────
   Les avis de la fiche Google de Lab’s Food (Places API, version « New »).

   Lu côté serveur seulement : la clé ne quitte jamais le serveur. Rien n'est
   gardé en cache (décision de MajorD, 16/12) : les conditions de Google pour
   l'Europe n'autorisent à stocker que le Place ID, pas le contenu des avis.
   Pour limiter le coût, l'accueil ne demande les avis que lorsque la section
   approche de l'écran, et la route se limite par adresse IP.

   Les avis sont rendus tels que Google les donne : ni tri, ni filtre, ni
   retouche (conditions de Google ; Code de la consommation, L111-7-2).
   ───────────────────────────────────────────────────────────────────────────── */

const FIELDS = ['rating', 'userRatingCount', 'googleMapsUri', 'googleMapsLinks', 'reviews'].join(',')
const TIMEOUT_MS = 8000

export type AvisGoogle = {
  id: string
  auteur: { nom: string; profil?: string; photo?: string }
  note?: number
  /** « il y a 3 semaines », écrit par Google dans la langue demandée. */
  quand?: string
  texte?: string
  /** Le texte dans sa langue d'origine, quand Google l'a traduit. */
  original?: string
  traduit: boolean
  lienMaps?: string
  /** Mois de la visite : Google demande de l'afficher pour la France. */
  visite?: { annee: number; mois: number }
}

export type FicheGoogle = {
  note?: number
  nombre?: number
  lienFiche?: string
  lienTousLesAvis?: string
  lienLaisserUnAvis?: string
  avis: AvisGoogle[]
}

type Texte = { text?: string; languageCode?: string }
type ReponsePlaces = {
  rating?: number
  userRatingCount?: number
  googleMapsUri?: string
  googleMapsLinks?: { reviewsUri?: string; writeAReviewUri?: string }
  reviews?: {
    name?: string
    rating?: number
    relativePublishTimeDescription?: string
    text?: Texte
    originalText?: Texte
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string }
    googleMapsUri?: string
    visitDate?: { year?: number; month?: number }
  }[]
}

/** `null` : pas configuré (clé ou Place ID absents). Lève une erreur si Google ne répond pas. */
export async function lireFicheGoogle(): Promise<FicheGoogle | null> {
  const cle = process.env.GOOGLE_PLACES_API_KEY
  const lieu = process.env.GOOGLE_PLACE_ID
  if (!cle || !lieu) return null

  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(lieu)}?languageCode=fr&regionCode=FR`,
    {
      headers: { 'X-Goog-Api-Key': cle, 'X-Goog-FieldMask': FIELDS },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  )
  if (!res.ok) throw new Error(`Places API : ${res.status}`)
  return versFiche((await res.json()) as ReponsePlaces)
}

function versFiche(r: ReponsePlaces): FicheGoogle {
  return {
    note: r.rating,
    nombre: r.userRatingCount,
    lienFiche: r.googleMapsUri,
    lienTousLesAvis: r.googleMapsLinks?.reviewsUri ?? r.googleMapsUri,
    lienLaisserUnAvis: r.googleMapsLinks?.writeAReviewUri,
    avis: (r.reviews ?? []).map((a, i) => {
      const traduit =
        !!a.originalText?.text &&
        !!a.text?.languageCode &&
        a.originalText.languageCode !== a.text.languageCode
      return {
        id: a.name ?? String(i),
        auteur: {
          nom: a.authorAttribution?.displayName ?? 'Utilisateur Google',
          profil: a.authorAttribution?.uri,
          photo: a.authorAttribution?.photoUri,
        },
        note: a.rating,
        quand: a.relativePublishTimeDescription,
        texte: a.text?.text ?? a.originalText?.text,
        original: traduit ? a.originalText?.text : undefined,
        traduit,
        lienMaps: a.googleMapsUri,
        visite:
          a.visitDate?.year && a.visitDate.month
            ? { annee: a.visitDate.year, mois: a.visitDate.month }
            : undefined,
      }
    }),
  }
}
