'use client'

import { RotateCw, UtensilsCrossed } from 'lucide-react'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'

// ── États partagés ──────────────────────────────────────────────────────────

/**
 * Le chargement d'un onglet, à la forme de ses cartes : plats (grille à deux
 * colonnes, photo + texte + pied), cartes (une par ligne), propositions
 * (grille à trois colonnes, photo en tête).
 */
export function TabSkeleton({ layout }: { layout: 'plats' | 'cartes' | 'propositions' }) {
  if (layout === 'propositions') {
    return (
      <SkeletonGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonCard key={i} className="p-0">
            <Skeleton className="aspect-[4/3] w-full rounded-none rounded-t-2xl" />
            <div className="space-y-2 p-4">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-9 w-28 rounded-full" />
            </div>
          </SkeletonCard>
        ))}
      </SkeletonGroup>
    )
  }

  if (layout === 'cartes') {
    return (
      <SkeletonGroup>
        <TabHeaderSkeleton />
        <div className="mt-4 space-y-4">
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} className="space-y-3">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
            <div className="flex gap-2">
              <Skeleton className="h-12 w-12 rounded-lg" />
              <Skeleton className="h-12 w-12 rounded-lg" />
              <Skeleton className="h-12 w-12 rounded-lg" />
            </div>
          </SkeletonCard>
        ))}
        </div>
      </SkeletonGroup>
    )
  }

  return (
    <SkeletonGroup>
      <TabHeaderSkeleton />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <SkeletonCard key={i} className="p-0">
          <div className="flex gap-4 p-4">
            <Skeleton className="h-24 w-24 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2 rounded-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-5 w-full" />
            </div>
          </div>
          <div className="flex gap-2 border-t border-[rgba(31,42,55,0.07)] px-4 py-3">
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
        </SkeletonCard>
      ))}
      </div>
    </SkeletonGroup>
  )
}

/** La ligne « n plats » + bouton, au-dessus des listes de plats et de cartes. */
function TabHeaderSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-11 w-36 rounded-full" />
    </div>
  )
}

export function Failure({ onRetry, what }: { onRetry: () => void; what: string }) {
  return (
    <div className="rounded-2xl bg-paper p-6">
      <p className="font-display text-lg font-bold text-navy">Chargement impossible</p>
      <p className="mt-1.5 max-w-prose text-sm text-ink-mid">
        Nous n’avons pas pu récupérer {what}. Rien n’est perdu.
      </p>
      <button onClick={onRetry} className="btn btn-primary mt-4 text-xs">
        <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
      </button>
    </div>
  )
}

export function Empty({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof UtensilsCrossed
  title: string
  text: string
  action?: React.ReactNode
}) {
  return (
    <div className="mt-4 rounded-2xl bg-paper px-6 py-12 text-center">
      <Icon className="mx-auto h-7 w-7 text-ink-soft" aria-hidden />
      <p className="mt-3 font-display text-lg font-bold text-navy">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-mid">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
