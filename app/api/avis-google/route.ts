import { NextResponse } from 'next/server'
import { lireFicheGoogle, type FicheGoogle } from '@/lib/google-reviews'

/* Les avis Google de l'accueil (API Business Profile, voir lib/google-reviews.ts).
   Gardés 1 h en mémoire, ce que les règles Business Profile permettent (30 jours
   au plus) : un visiteur ne déclenche presque jamais d'appel à Google, et le
   quota (300 requêtes par minute) reste loin. Un échec est gardé 5 min, pour ne
   pas relancer Google à chaque visite pendant une panne. */

const DUREE_MS = 60 * 60 * 1000
const DUREE_ECHEC_MS = 5 * 60 * 1000

let memoire: { fiche: FicheGoogle | null; jusqua: number } | null = null
let enCours: Promise<FicheGoogle | null> | null = null

async function fiche(): Promise<FicheGoogle | null> {
  if (memoire && Date.now() < memoire.jusqua) return memoire.fiche
  enCours ??= lireFicheGoogle()
    .then((f) => {
      memoire = { fiche: f, jusqua: Date.now() + DUREE_MS }
      return f
    })
    .catch((e) => {
      console.error('[avis-google]', e)
      memoire = { fiche: null, jusqua: Date.now() + DUREE_ECHEC_MS }
      return null
    })
    .finally(() => {
      enCours = null
    })
  return enCours
}

export async function GET() {
  const f = await fiche()
  // Rien à montrer n'est pas une panne : 204, pour ne pas compter comme un échec dans Sentry.
  if (!f || f.avis.length === 0) return new NextResponse(null, { status: 204 })
  return NextResponse.json(f, { headers: { 'Cache-Control': 'public, max-age=300' } })
}
