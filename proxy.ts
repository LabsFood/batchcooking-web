import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'

// Les deux espaces connectés sont privés. Le reste du site (vitrine, menu,
// réservation publique) reste accessible sans compte — la gate de réservation
// côté client s'occupe d'inviter à se connecter au bon moment.
//
// `/espace-chef` manquait ici : il répondait 200 à un visiteur anonyme et ne
// s'appuyait que sur la garde client de son layout.
const isProtectedRoute = createRouteMatcher([
  '/espace-client(.*)',
  '/espace-chef(.*)',
])

const garde = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})

/*
 * Relais PostHog (UE), same-origin pour que les bloqueurs de pub laissent passer.
 * Fait ici et pas dans les `rewrites` de next.config : un rewrite transmet tous les
 * en-têtes du navigateur, donc aussi le cookie de session Clerk.
 * Tout passe par eu.i.posthog.com : eu-assets est derrière Cloudflare (erreur 1000
 * depuis un site Cloudflare).
 */
const POSTHOG = 'https://eu.i.posthog.com'

function relaisPostHog(req: NextRequest) {
  const headers = new Headers(req.headers)
  headers.delete('cookie')
  headers.delete('authorization')
  const { pathname, search } = new URL(req.url)
  return NextResponse.rewrite(POSTHOG + pathname.slice('/ingest'.length) + search, {
    request: { headers },
  })
}

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (req.nextUrl.pathname.startsWith('/ingest/')) return relaisPostHog(req)
  // Lien signé, sans session : Clerk pourrait rediriger l'iPhone avant le calendrier.
  if (req.nextUrl.pathname.startsWith('/api/agenda/')) return NextResponse.next()
  return garde(req, event)
}

export const config = {
  matcher: [
    // Ignore les fichiers statiques et les internals Next, sauf s'ils sont
    // présents dans les search params, ainsi que les relais Sentry (/monitoring)
    // et PostHog (/ingest), qui n'ont rien à faire de Clerk. /ingest a sa propre
    // ligne plus bas : il passe par relaisPostHog, jamais par Clerk.
    '/((?!_next|monitoring|ingest|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/ingest/:path*',
  ],
}
