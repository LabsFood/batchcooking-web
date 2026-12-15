import type { Metadata } from 'next'
import Link from 'next/link'

/* Page introuvable : un ancien lien (souvent depuis Instagram) ou une faute de
   frappe. Un seul bouton principal vers les menus, un lien vers l'accueil. La
   navbar et le pied de page viennent de PublicChrome. */

export const metadata: Metadata = {
  title: 'Page introuvable',
  robots: { index: false },
}

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center bg-cream pb-16 pt-32">
      <div className="container-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-amber-ink">
          Erreur 404
        </p>
        <h1
          className="mb-4 mt-2.5 max-w-xl font-display font-bold leading-[1.08] text-navy"
          style={{ fontSize: 'clamp(2rem, 5vw, 2.5rem)', letterSpacing: '-0.02em' }}
        >
          Cette page n’existe pas, ou plus.
        </h1>
        <p className="max-w-lg text-base leading-relaxed text-ink-mid">
          Le lien est peut-être ancien, ou l’adresse contient une faute de frappe. Les menus de
          la semaine, eux, sont bien là.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Link href="/menu" className="btn btn-amber">
            Voir les menus
          </Link>
          <Link
            href="/"
            className="text-sm font-semibold text-navy underline decoration-navy/35 underline-offset-4 hover:decoration-navy"
          >
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </div>
  )
}
