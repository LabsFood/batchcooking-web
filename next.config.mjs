import { withSentryConfig } from '@sentry/nextjs/config'

// L'API est appelée en direct : une URL relative (l'ancien « /lf-api ») ne mène
// plus nulle part, et chaque écran connecté tomberait en erreur. On arrête le
// build plutôt que de livrer un site muet.
if (process.env.NEXT_PUBLIC_API_URL?.startsWith('/')) {
  throw new Error(
    `NEXT_PUBLIC_API_URL vaut « ${process.env.NEXT_PUBLIC_API_URL} » : le relais /lf-api a été retiré, ` +
      "mettez l'URL complète de l'API (ex. https://lf-api-develop.up.railway.app).",
  )
}

// Sur toutes les réponses. Pas de CSP sur les scripts : Clerk, Stripe, PostHog et Google
// en chargent d'autres domaines, il faudrait d'abord la passer en « report-only ».
const SECURITY_HEADERS = [
  // Le site ne s'affiche dans le cadre d'aucun autre site (détournement de clic).
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Ce domaine seulement : les autres sous-domaines de labsfood.fr n'en dépendent pas.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
]

const nextConfig = {
  // Version livrée, figée au build : le service worker s'en sert pour vider ses caches.
  env: {
    NEXT_PUBLIC_VERSION_SITE: (process.env.RAILWAY_GIT_COMMIT_SHA ?? Date.now().toString(36)).slice(0, 12),
  },
  // 'standalone' sert a construire l'image Docker (Coolify).
  // Sur Vercel il casse le file tracing : onBuildComplete cherche
  // .next/next-server.js.nft.json, absent en mode standalone.
  // VERCEL=1 est injecte automatiquement par la plateforme.
  output: process.env.VERCEL ? undefined : 'standalone',
  // Les chemins de l'API PostHog finissent par « / » : pas de redirection.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: SECURITY_HEADERS },
      // Ni le navigateur ni Cloudflare ne gardent le service worker.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ]
  },
  async redirects() {
    return [
      // L'ancien domaine servait une copie du site. Les liens déjà partis (e-mails, retours
      // de Stripe) arrivent au bon endroit, paramètres compris. Restent en place : les
      // fichiers et relais dont se sert une page encore ouverte, et le service worker,
      // qui ne se met pas à jour à travers une redirection.
      {
        source: '/:path((?!_next/|monitoring|ingest/|sw\\.js).*)',
        has: [{ type: 'host', value: 'batchcooking.labsfood.fr' }],
        destination: 'https://www.labsfood.fr/:path',
        statusCode: 301,
      },
    ]
  },
  // Aucun relais ici. PostHog (/ingest) est dans proxy.ts, qui en retire les
  // cookies. Plus de /lf-api : le navigateur appelle l'API en direct
  // (NEXT_PUBLIC_API_URL). Le CORS du backend annonce GET, HEAD, POST, PUT,
  // PATCH et DELETE depuis le 03/10, et le relais bloquait en prod.
  images: {
    // Les photos d'Unsplash affichées par `next/image` (`components/home/Concept.tsx`, pages
    // de connexion et d'inscription), et rien d'autre : un domaine entier laisserait
    // n'importe qui faire redimensionner ses images par notre serveur.
    // `tests/images.test.ts` vérifie qu'aucune ne manque.
    remotePatterns: [
      '/photo-1547592180-85f173990554',
      '/photo-1490474418585-ba9bad8fd0ea',
      '/photo-1466637574441-749b8f19452f',
      '/photo-1556909114-f6e7ad7d3136',
    ].map((pathname) => ({ protocol: 'https', hostname: 'images.unsplash.com', pathname })),
  },
}

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT ?? 'batchcooking-web',
  // Sans jeton, le build passe : seul l'envoi des source maps est sauté.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // `.git` n'est pas dans le contexte Docker : Railway fournit le commit.
  release: { name: process.env.RAILWAY_GIT_COMMIT_SHA },
  // Les événements passent par le site : les bloqueurs ne les coupent pas.
  tunnelRoute: '/monitoring',
  widenClientFileUpload: true,
  silent: !process.env.CI,
})
