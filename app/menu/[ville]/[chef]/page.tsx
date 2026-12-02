import { notFound, permanentRedirect } from 'next/navigation'
import { pageMetadata } from '@/lib/seo'
import JsonLd from '@/components/seo/JsonLd'
import { batchCookerGraph, breadcrumb } from '@/lib/structured-data'
import { publicGet } from '@/lib/api/server'
import type { ChefVitrine } from '@/lib/api/menus'
import { vitrinePath } from '@/lib/villes'
import { villeDuSlug } from '@/lib/villes.server'
import VitrineClient from './VitrineClient'

/* ─────────────────────────────────────────────────────────────────────────────
   La vitrine publique d'un batch cooker : `/menu/<ville>/<prénom>`.

   C'est le lien qu'il met sur ses réseaux. La fiche est lue côté serveur
   (titre, description et texte dans le HTML, pour les moteurs et les aperçus
   de lien), puis la carte se compose comme dans la modale de `/menu`.

   Une seule adresse par batch cooker : une ville qui n'est pas la sienne
   redirige (301) vers la bonne, pour ne pas avoir deux pages identiques.
   ───────────────────────────────────────────────────────────────────────────── */

type Params = Promise<{ ville: string; chef: string }>

const lire = (slug: string) => publicGet<ChefVitrine>(`/chefs/by-slug/${encodeURIComponent(slug)}`)

export async function generateMetadata({ params }: { params: Params }) {
  const { ville, chef: slug } = await params
  const chef = await lire(slug)
  if (!chef) return {}
  const prenom = chef.displayName.split(/\s+/)[0]
  const lieu = (await villeDuSlug(ville))?.a ?? (chef.city ? `à ${chef.city}` : '')
  return pageMetadata({
    title: `${prenom}, batch cooker ${lieu}`.trim(),
    description: `${prenom} cuisine chez vous les repas de la semaine ${lieu}. Sa carte, ses formules et ses avis. Crédit d’impôt de 50 %.`.slice(0, 160),
    path: vitrinePath(chef) ?? `/menu/${ville}/${slug}`,
    // L'aperçu du lien partagé sur les réseaux : son visage plutôt que le visuel du site.
    image: chef.avatarUrl
      ? { url: chef.avatarUrl, width: 400, height: 400, alt: chef.displayName }
      : undefined,
  })
}

export default async function VitrinePage({ params }: { params: Params }) {
  const { ville, chef: slug } = await params
  const chef = await lire(slug)
  if (chef === null) notFound()
  if (chef) {
    const bon = vitrinePath(chef)
    if (bon && bon !== `/menu/${ville}/${slug}`) permanentRedirect(bon)
  }
  const v = await villeDuSlug(ville)
  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Accueil', path: '/' },
          { name: 'Menus', path: '/menu' },
          ...(v ? [{ name: v.nom, path: `/menu/${v.slug}` }] : []),
          { name: chef?.displayName ?? slug, path: `/menu/${ville}/${slug}` },
        ])}
      />
      {chef && (
        <JsonLd
          data={batchCookerGraph({ ...chef, path: vitrinePath(chef) ?? `/menu/${ville}/${slug}` })}
        />
      )}
      <VitrineClient slug={slug} ville={v ?? null} initial={chef ?? undefined} />
    </>
  )
}
