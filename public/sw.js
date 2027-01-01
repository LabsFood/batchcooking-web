/*
 * Service worker du site installable.
 *
 * `?v=` est la version livrée (PWARegister) : chaque mise en ligne enregistre une
 * nouvelle adresse, donc un nouveau service worker, sans dépendre du cache de
 * Cloudflare, qui garde les .js plusieurs heures.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'

// Fichiers dont le nom change avec le contenu : valables d'une version à l'autre.
const STATIQUES = 'labsfood-statiques'
// Images et pages publiques : repartent de zéro à chaque version.
const IMAGES = `labsfood-images-${VERSION}`
const PAGES = `labsfood-pages-${VERSION}`
// À part : dans PAGES, l'écran hors connexion finirait effacé par la limite de taille.
const SECOURS = `labsfood-secours-${VERSION}`

const LIMITES = { [STATIQUES]: 250, [IMAGES]: 80, [PAGES]: 20 }

const HORS_CONNEXION = '/hors-connexion/index.html'
const A_GARDER = [
  HORS_CONNEXION,
  '/hors-connexion/logo.png',
  '/hors-connexion/fraunces-700.woff2',
  '/hors-connexion/montserrat.woff2',
]

// Jamais une page connectée sur le téléphone : elle y resterait après la déconnexion.
const PRIVE = /^\/(espace-client|espace-chef|auth|apres-connexion|retour-stripe|api)(\/|$)/

// Pas de skipWaiting : la nouvelle version prend la main quand le site est fermé. La prendre
// pendant la navigation pouvait figer la page suivante. Les pages, elles, viennent toujours
// du réseau d'abord : rien n'est périmé en attendant.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SECOURS)
      // Un fichier manquant ne bloque pas l'installation. `reload` : pas la copie du navigateur.
      .then((cache) =>
        Promise.allSettled(A_GARDER.map((u) => cache.add(new Request(u, { cache: 'reload' })))),
      ),
  )
})

self.addEventListener('activate', (event) => {
  const actuels = [STATIQUES, IMAGES, PAGES, SECOURS]
  event.waitUntil(
    caches
      .keys()
      // Efface aussi « labsfood-v1-* », qui gardait des pages connectées et des images périmées.
      .then((noms) =>
        Promise.all(
          noms
            .filter((n) => n.startsWith('labsfood-') && !actuels.includes(n))
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Le calendrier de l'iPhone : le système doit recevoir la réponse directement.
  if (url.pathname.startsWith('/api/agenda/')) return

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheDAbord(event))
  } else if (/\.(?:png|jpe?g|svg|webp|avif|ico|gif|woff2?|ttf|otf)$/.test(url.pathname)) {
    event.respondWith(cachePuisMiseAJour(event))
  } else if (request.mode === 'navigate') {
    event.respondWith(reseauDAbord(event, !PRIVE.test(url.pathname)))
  }
})

/** Ce que le serveur interdit de garder (`no-store`, `private`) ne l'est pas ; une redirection non plus. */
function gardable(response) {
  const regle = response.headers.get('cache-control') || ''
  return response.ok && response.status === 200 && !response.redirected && !/no-store|private/.test(regle)
}

async function garder(nom, request, response) {
  try {
    const cache = await caches.open(nom)
    await cache.put(request, response)
    const cles = await cache.keys()
    await Promise.all(cles.slice(0, Math.max(0, cles.length - LIMITES[nom])).map((k) => cache.delete(k)))
  } catch {
    // Stockage plein ou refusé : le site marche sans.
  }
}

async function cacheDAbord(event) {
  const cache = await caches.open(STATIQUES)
  const garde = await cache.match(event.request)
  if (garde) return garde
  const response = await fetch(event.request)
  if (gardable(response)) event.waitUntil(garder(STATIQUES, event.request, response.clone()))
  return response
}

async function cachePuisMiseAJour(event) {
  const garde = await caches.match(event.request)
  const reseau = fetch(event.request).then((response) => {
    if (gardable(response)) event.waitUntil(garder(IMAGES, event.request, response.clone()))
    return response
  })
  if (!garde) return reseau
  event.waitUntil(reseau.catch(() => undefined))
  return garde
}

async function reseauDAbord(event, publique) {
  try {
    const response = await fetch(event.request)
    if (publique && gardable(response)) {
      event.waitUntil(garder(PAGES, event.request, response.clone()))
    }
    return response
  } catch (erreur) {
    const garde = (publique && (await caches.match(event.request))) || (await caches.match(HORS_CONNEXION))
    if (garde) return garde
    throw erreur
  }
}

/* ── Notifications du téléphone ─────────────────────────────────────────── */

// iPhone retire l'autorisation à un site qui reçoit sans rien afficher : on affiche toujours.
self.addEventListener('push', (event) => {
  let avis = {}
  try {
    avis = event.data?.json() ?? {}
  } catch {
    // Contenu illisible : le titre par défaut suffit.
  }
  event.waitUntil(
    self.registration.showNotification(avis.title || 'Lab’s Food', {
      body: avis.body || '',
      icon: '/icone-app-192.png',
      badge: '/icone-notification.png',
      // Un deuxième message de la même conversation remplace le premier.
      tag: avis.tag,
      lang: 'fr',
      data: { url: avis.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const cible = new URL(event.notification.data?.url || '/apres-connexion', self.location.origin)
  // Jamais hors de notre site, quel que soit le contenu reçu.
  if (cible.origin !== self.location.origin) return
  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: 'window' })
      const ouverte = fenetres[0]
      if (!ouverte) return self.clients.openWindow(cible.href)
      try {
        await ouverte.focus()
        await ouverte.navigate(cible.href)
      } catch {
        // Une fenêtre que ce service worker ne contrôle pas ne se laisse pas conduire.
        await self.clients.openWindow(cible.href)
      }
    })(),
  )
})
