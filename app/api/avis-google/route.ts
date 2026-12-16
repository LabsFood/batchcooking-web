import { NextResponse, type NextRequest } from 'next/server'
import { lireFicheGoogle } from '@/lib/google-reviews'

/* Les avis Google de l'accueil, relus chez Google à chaque appel (aucun cache,
   voir lib/google-reviews.ts). Chaque appel est facturé : on en accepte au plus
   LIMITE par adresse IP et par fenêtre. Le compteur vit dans le processus :
   assez pour arrêter une boucle ou un robot, pas un garde-fou de facturation
   (c'est le quota journalier fixé dans Google Cloud). */

const LIMITE = 10
const FENETRE_MS = 10 * 60 * 1000
const appels = new Map<string, { n: number; depuis: number }>()

function tropDAppels(ip: string) {
  const maintenant = Date.now()
  if (appels.size > 5000) appels.clear()
  const c = appels.get(ip)
  if (!c || maintenant - c.depuis > FENETRE_MS) {
    appels.set(ip, { n: 1, depuis: maintenant })
    return false
  }
  c.n += 1
  return c.n > LIMITE
}

const SANS_CACHE = { 'Cache-Control': 'no-store' }

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnue'
  if (tropDAppels(ip)) return new NextResponse(null, { status: 429, headers: SANS_CACHE })

  try {
    const fiche = await lireFicheGoogle()
    if (!fiche) return new NextResponse(null, { status: 404, headers: SANS_CACHE })
    return NextResponse.json(fiche, { headers: SANS_CACHE })
  } catch (e) {
    console.error('[avis-google]', e)
    return new NextResponse(null, { status: 502, headers: SANS_CACHE })
  }
}
