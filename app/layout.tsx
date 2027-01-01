import type { Metadata, Viewport } from 'next'
import { Montserrat, DM_Mono } from 'next/font/google'
import localFont from 'next/font/local'
import { ClerkProvider } from '@clerk/nextjs'
import { frFR } from '@clerk/localizations'
import './globals.css'
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/seo'
import Providers from '@/components/layout/Providers'
import PublicChrome from '@/components/layout/PublicChrome'
import PWARegister from '@/components/shared/PWARegister'

// ── Fraunces — display serif (fichier local, police variable) ─────────────────
// Le fichier d'origine (358 Ko) réduit à 81 Ko : caractères latins, axes `wght` et `opsz`
// gardés, `SOFT` et `WONK` figés à leur valeur par défaut (0 et 1). Même rendu au pixel.
// À refaire avec fonttools : `varLib.instancer … SOFT=0 WONK=1`, puis `pyftsubset … woff2`.
const fraunces = localFont({
  src: [
    {
      path: './fonts/fraunces.woff2',
      style: 'normal',
      weight: '100 900',
    },
  ],
  variable: '--font-fraunces',
  display: 'swap',
})

// ── Montserrat — sans-serif pour le corps ─────────────────────────────────────
const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-montserrat',
  display: 'swap',
})

// ── DM Mono — pour les labels/références ─────────────────────────────────────
const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
})

// Le pack frFR de Clerk laisse cette clé à undefined : sans override, le champ
// mot de passe de l'inscription retombe sur l'anglais « Create a password ».
const clerkLocalization = {
  ...frFR,
  formFieldInputPlaceholder__signUpPassword: 'Choisissez un mot de passe',
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'food',
  manifest: '/site.webmanifest',
  // Chaque page publique surcharge ce canonical avec son propre chemin.
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
    other: [
      { rel: 'icon', url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { rel: 'icon', url: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    // L'heure et la batterie dans leur propre bande, jamais sur le titre de la page.
    statusBarStyle: 'default',
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    // Même valeur que le canonical de l'accueil, pour que les deux sortent à l'identique.
    url: '/',
    type: 'website',
    locale: 'fr_FR',
    siteName: SITE_NAME,
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FBFCFD' },
    { media: '(prefers-color-scheme: dark)', color: '#2C3E50' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      // globals.css définit scroll-behavior: smooth — Next 16 ne neutralise plus
      // le smooth scroll pendant les navigations sans cet attribut.
      data-scroll-behavior="smooth"
      className={`${fraunces.variable} ${montserrat.variable} ${dmMono.variable}`}
    >
      <body className="bg-cream text-ink font-body antialiased">
        <ClerkProvider localization={clerkLocalization}>
          <Providers>
            <PublicChrome>{children}</PublicChrome>
          </Providers>
        </ClerkProvider>
        <PWARegister />
      </body>
    </html>
  )
}
