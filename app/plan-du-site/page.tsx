import Link from 'next/link'
import JsonLd from '@/components/seo/JsonLd'
import Bandeau from '@/components/villes/Bandeau'
import { lireCodesEnLigne } from '@/lib/codes.server'
import { BLOG_URL, lireThemes } from '@/lib/guides.server'
import { pageMetadata } from '@/lib/seo'
import { breadcrumb } from '@/lib/structured-data'
import { rangerVilles } from '@/lib/villes'
import { lireVilles } from '@/lib/villes.server'

/* ─────────────────────────────────────────────────────────────────────────────
   Le plan du site, fait pour garder sa taille (MajorD, 28/12) : les villes, pas
   leurs batch cookers ; les thèmes du blog, pas leurs articles. Chacun se trouve
   un clic plus loin, et `sitemap.xml` les liste tous pour les moteurs.
   ───────────────────────────────────────────────────────────────────────────── */

export const revalidate = 300

export const metadata = pageMetadata({
  title: 'Plan du site',
  description:
    'Toutes les pages de Lab’s Food rangées par sujet : réserver une session, nos villes, nos guides, votre espace et les informations légales.',
  path: '/plan-du-site',
})

type Lien = { label: string; href: string }

export default async function PlanDuSitePage() {
  const [{ pages }, themes, codes] = await Promise.all([
    lireVilles(),
    lireThemes(),
    lireCodesEnLigne(),
  ])
  const villes = rangerVilles(pages)

  return (
    <div className="page-transition min-h-screen bg-cream pb-24 pt-24">
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Plan du site', path: '/plan-du-site' },
        ])}
      />
      <Bandeau titre="Plan du site" texte="Toutes les pages de Lab’s Food, rangées par sujet." />
      <div className="container-xl gap-12 py-12 sm:columns-2 lg:columns-3 lg:py-14">
        <Groupe
          titre="Réserver"
          liens={[
            { label: 'Accueil', href: '/' },
            { label: 'Menu et tarifs', href: '/menu' },
            ...(codes?.giftCards
              ? [{ label: 'Offrir une carte cadeau', href: '/carte-cadeau' }]
              : []),
            { label: 'Questions fréquentes', href: '/faq' },
          ]}
        />
        <Groupe
          titre="Nos villes"
          liens={[{ label: 'Toutes nos villes', href: '/nos-villes' }]}
          sousGroupes={villes.map((g) => ({
            titre: g.titre,
            liens: g.villes.map((v) => ({ label: v.name, href: `/menu/${v.slug}` })),
          }))}
        />
        <Groupe
          titre="Nos guides"
          liens={[
            { label: 'Tous les guides', href: BLOG_URL },
            ...themes.map((t) => ({ label: t.nom, href: t.url })),
          ]}
        />
        <Groupe
          titre="Lab’s Food"
          liens={[
            { label: 'Notre histoire', href: '/a-propos' },
            { label: 'Contact', href: '/contact' },
            { label: 'Devenir batch cooker', href: '/devenir-chef' },
          ]}
        />
        <Groupe
          titre="Votre espace"
          liens={[
            { label: 'Connexion', href: '/auth/login' },
            { label: 'Inscription', href: '/auth/register' },
          ]}
        />
        <Groupe
          titre="Informations légales"
          liens={[
            { label: 'Mentions légales', href: '/mentions-legales' },
            { label: 'Conditions générales de vente', href: '/cgv' },
            { label: 'Conditions générales d’utilisation', href: '/cgu' },
            { label: 'Confidentialité', href: '/confidentialite' },
          ]}
        />
      </div>
    </div>
  )
}

function Groupe({
  titre,
  liens,
  sousGroupes = [],
}: {
  titre: string
  liens: Lien[]
  /** Les villes : à la suite tant qu'elles sont peu, sous leur région ensuite. */
  sousGroupes?: { titre: string | null; liens: Lien[] }[]
}) {
  return (
    <section className="break-inside-avoid pb-12">
      <h2 className="font-display text-2xl font-bold leading-tight text-navy">{titre}</h2>
      <Liste liens={[...liens, ...sousGroupes.filter((g) => !g.titre).flatMap((g) => g.liens)]} />
      {sousGroupes.map(
        (g) =>
          g.titre && (
            <div key={g.titre} className="mt-5 break-inside-avoid">
              <h3 className="text-sm text-ink-mid">{g.titre}</h3>
              <Liste liens={g.liens} />
            </div>
          ),
      )}
    </section>
  )
}

function Liste({ liens }: { liens: Lien[] }) {
  return (
    <ul className="mt-2">
      {liens.map((l) => (
        <li key={l.href}>
          <Link
            href={l.href}
            className="inline-block py-2 font-semibold text-navy underline-offset-4 hover:underline"
          >
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
