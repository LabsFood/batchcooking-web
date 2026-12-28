'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, ChevronRight, MapPin, Share2, Star, Users } from 'lucide-react'
import { Avatar, MenuDialog } from '@/components/menu/ChefMenuBrowser'
import { ReserverAction } from '@/components/menu/ReserverAction'
import { useChefBySlug, type ChefVitrine } from '@/lib/api/menus'
import { useDiets } from '@/lib/api/referentials'
import { ratingLabel } from '@/lib/api/reviews'
import { lieuDuChef } from '@/lib/menu/lieu'
import type { Ville } from '@/lib/villes'

/* ─────────────────────────────────────────────────────────────────────────────
   La vitrine d'un batch cooker, en page. Le bandeau dit qui il est et où il
   cuisine ; dessous, exactement la carte de la modale de `/menu` (formule,
   plats, réservation), pour qu'un client arrivé par un lien partagé réserve
   sans détour.
   ───────────────────────────────────────────────────────────────────────────── */

export default function VitrineClient({
  slug,
  ville,
  initial,
}: {
  slug: string
  ville: Ville | null
  initial?: ChefVitrine
}) {
  const fiche = useChefBySlug(slug, initial)
  const diets = useDiets([])
  const dietLabel = (code: string) => diets.find((d) => d.code === code)?.label ?? code
  const chef = fiche.data
  const card = chef?.weekCard

  return (
    <div className="page-transition min-h-screen bg-cream pt-24">
      <section className="relative overflow-hidden bg-navy py-10 text-white lg:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(120% 90% at 85% 0%, rgba(243,156,18,0.16) 0%, rgba(44,62,80,0) 55%), linear-gradient(105deg, #1F2D3D 0%, #2C3E50 100%)',
          }}
        />
        <div className="container-xl relative">
          {/* Le fil d'Ariane ramène à la ville : c'est là qu'on compare. */}
          <nav aria-label="Fil d’Ariane" className="mb-6 flex flex-wrap items-center gap-1 text-xs text-white/65">
            <Link href="/menu" className="hover:text-white">Menus</Link>
            {ville && (
              <>
                <ChevronRight className="h-3 w-3" aria-hidden />
                <Link href={`/menu/${ville.slug}`} className="hover:text-white">{ville.nom}</Link>
              </>
            )}
            <ChevronRight className="h-3 w-3" aria-hidden />
            <span aria-current="page" className="text-white/90">{chef?.displayName ?? '…'}</span>
          </nav>

          {card ? (
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <Avatar card={card} className="h-20 w-20 text-2xl ring-4 ring-white/10 sm:h-24 sm:w-24" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-amber">
                  Batch cooker {ville?.a ?? (chef.city ? `à ${chef.city}` : '')}
                </p>
                <h1
                  className="mt-1 font-display font-bold leading-[1.05] text-white"
                  style={{ fontSize: 'clamp(2rem, 4.2vw, 3rem)', letterSpacing: '-0.02em' }}
                >
                  {chef.displayName}
                </h1>
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-white/80">
                  {lieuDuChef(chef) && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-amber" aria-hidden /> {lieuDuChef(chef)}
                    </span>
                  )}
                  {chef.rating != null && (
                    <span className="inline-flex items-center gap-1.5">
                      <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
                      <span className="font-semibold text-white">{ratingLabel(chef.rating)}</span>
                      {chef.reviewCount != null && ` (${chef.reviewCount} avis)`}
                    </span>
                  )}
                  {chef.sessionsDone > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-amber" aria-hidden /> {chef.sessionsDone} sessions
                    </span>
                  )}
                  {chef.acceptsCesu && (
                    <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber-deep">
                      CESU accepté
                    </span>
                  )}
                </p>
              </div>
              <Partager nom={chef.displayName} />
            </div>
          ) : (
            <div aria-busy="true" className="flex items-center gap-6">
              <span className="h-24 w-24 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
              <span className="h-10 w-64 animate-pulse rounded-lg bg-white/10 motion-reduce:animate-none" />
            </div>
          )}
        </div>
      </section>

      <section className="container-xl">
        {fiche.isLoadingError && !card ? (
          <p className="py-16 text-center text-ink-mid">
            Cette vitrine ne se charge pas pour l’instant.{' '}
            <button type="button" onClick={() => fiche.refetch()} className="font-semibold text-navy underline">
              Réessayer
            </button>
          </p>
        ) : (
          <MenuDialog
            variant="page"
            menu={card ?? null}
            onClose={() => {}}
            dietLabel={dietLabel}
            renderAction={(ctx) => <ReserverAction {...ctx} />}
          />
        )}

        {ville && (
          <p className="pb-16 pt-4 text-center text-sm">
            <Link href={`/menu/${ville.slug}`} className="font-semibold text-navy underline-offset-4 hover:underline">
              Voir les autres batch cookers {ville.a}
            </Link>
          </p>
        )}
      </section>
    </div>
  )
}

/**
 * Le lien à mettre sur ses réseaux. Le partage natif sur téléphone, la copie
 * ailleurs ; l'adresse copiée est la canonique, sans paramètre.
 */
function Partager({ nom }: { nom: string }) {
  const [copie, setCopie] = useState(false)
  const partager = async () => {
    const url = window.location.origin + window.location.pathname
    if (navigator.share) {
      await navigator.share({ title: `${nom}, batch cooker`, url }).catch(() => {})
      return
    }
    await navigator.clipboard?.writeText(url).catch(() => {})
    setCopie(true)
    setTimeout(() => setCopie(false), 2000)
  }
  return (
    <button
      type="button"
      onClick={partager}
      className="hit inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-white/70 sm:self-center"
    >
      {copie ? <Check className="h-4 w-4" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
      {copie ? 'Lien copié' : 'Partager'}
    </button>
  )
}
