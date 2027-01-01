import { notFound } from 'next/navigation'
import { pageMetadata } from '@/lib/seo'
import VilleClient from './VilleClient'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumb, villeGraph } from '@/lib/structured-data'
import { lireCartes } from '@/lib/menu/cartes.server'
import { VILLES } from '@/lib/villes'
import { autourDeLaVille, villeDuSlug } from '@/lib/villes.server'

/* Les trois zones sont construites au build ; une ville hors zone se rend à
   la demande, et seulement si un batch cooker y vit (sinon 404). */
export const dynamicParams = true

export function generateStaticParams() {
  return VILLES.map((v) => ({ ville: v.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }) {
  const ville = await villeDuSlug((await params).ville)
  if (!ville) return {}
  return pageMetadata({
    // « batch cooking + ville », la forme cherchée (Search Console, 30/12) ; 60 caractères au plus.
    title: `Batch cooking ${ville.a}, à domicile`,
    description: `${ville.intro.split(' : ')[0]}. Choisissez votre batch cooker ${ville.a} et ses plats de la semaine.`.slice(0, 160),
    path: `/menu/${ville.slug}`,
  })
}

export default async function VillePage({ params }: { params: Promise<{ ville: string }> }) {
  const ville = await villeDuSlug((await params).ville)
  if (!ville) notFound()
  const [{ batchCookers, ailleurs }, cartes] = await Promise.all([
    autourDeLaVille(ville.slug),
    lireCartes(ville.slug),
  ])
  // Toutes les vitrines de la ville, avec ville et plats pour celles qui ont une carte.
  const servies = batchCookers.map((b) => cartes.find((c) => c.href === b.href) ?? b)
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Menus', path: '/menu' },
          { name: ville.nom, path: `/menu/${ville.slug}` },
        ])}
      />
      <JsonLd data={villeGraph(ville)} />
      <VilleClient ville={ville} batchCookers={servies} ailleurs={ailleurs} />
    </>
  )
}
