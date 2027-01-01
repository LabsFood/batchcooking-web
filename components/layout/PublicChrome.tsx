'use client'

import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import CookieBanner from '@/components/shared/CookieBanner'
import PromoSiBesoin from '@/components/shared/PromoSiBesoin'

/* Espaces connectés et parcours d'inscription : ils portent leur propre
   chrome (sidebar / topbar), la navbar et le footer publics n'y ont pas leur
   place. */
const HIDDEN_PREFIXES = ['/espace-client', '/espace-chef', '/devenir-chef', '/auth']

export default function PublicChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const hideChrome = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))

  // Le choix des cookies est demandé partout, espaces connectés compris.
  return (
    <>
      {/* Au clavier, le premier arrêt : sauter le menu. Invisible sinon. */}
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-navy focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Aller au contenu
      </a>
      {!hideChrome && <Navbar />}
      <main id="contenu" tabIndex={-1} className="min-h-screen focus:outline-none">{children}</main>
      {!hideChrome && <Footer />}
      <CookieBanner />
      {/* Elle lit `?promo=1` : une page statique veut une limite de Suspense. */}
      <Suspense fallback={null}>
        <PromoSiBesoin />
      </Suspense>
    </>
  )
}
