import { NextResponse } from 'next/server'

/*
 * La session au format calendrier, servie par le site : l'iPhone ouvre la fiche
 * « Ajouter » d'Apple sur une adresse du site, et revient ensuite à la page, même dans
 * l'application installée (une autre adresse, un `blob:` ou un `data:` n'y marchent pas).
 * Le nom du fichier est signé par l'API (`GET /me/bookings/:id/calendar-link`).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const { fichier } = await params
  const ics = /^[0-9a-f-]{36}\.[\w-]{43}\.ics$/.test(fichier) ? await lire(fichier) : null
  // Jamais une page d'erreur : l'application installée n'a pas de bouton retour.
  // Adresse relative : derrière le proxy de Railway, `req.url` n'est pas celle du site.
  if (!ics) return new NextResponse(null, { status: 303, headers: { Location: '/espace-client/commandes' } })
  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="session.ics"',
      'Cache-Control': 'private, no-store',
    },
  })
}

async function lire(fichier: string) {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/calendar/booking/${fichier}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })
    return r.ok ? await r.text() : null
  } catch (e) {
    console.error('[agenda]', e)
    return null
  }
}
