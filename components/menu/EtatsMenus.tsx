'use client'

import type { ReactNode } from 'react'
import { ChefHat } from 'lucide-react'
import { semaineCourte } from '@/lib/api/menus'
import type { MenuFilters } from './filtres/etat'

/** Le squelette d'attente : trois cartes, à la place qu'elles occuperont. */
export function MenusLoading() {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[30rem] animate-pulse rounded-2xl bg-paper" />
      ))}
    </div>
  )
}

export function MenusError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-[rgba(31,42,55,0.18)] bg-paper px-6 py-14 text-center">
      <ChefHat className="mx-auto mb-4 h-8 w-8 text-ink-soft" aria-hidden />
      <h2 className="font-display text-xl font-bold text-navy">
        Les cartes de la semaine n’arrivent pas
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-mid">
        Le service n’a pas répondu. Ce n’est pas vous : réessayez dans un instant.
      </p>
      <button type="button" onClick={onRetry} className="btn btn-outline mt-6 text-xs">
        Réessayer
      </button>
    </div>
  )
}

export function NoMenus({
  onReset,
  filtered,
  filters,
  children,
}: {
  onReset: () => void
  /** Aucun résultat après filtrage, ou aucun batch cooker du tout. */
  filtered?: boolean
  /**
   * Donné, l'écran peut proposer la semaine suivante — le cas le plus
   * fréquent d'une carte vide n'est pas qu'il n'y ait personne, c'est que la
   * semaine regardée soit déjà prise ou presque finie.
   */
  filters?: MenuFilters
  children?: ReactNode
}) {
  const suivante =
    filters && filters.mode === 'semaine'
      ? filters.semaines[filters.semaines.indexOf(filters.semaine) + 1]
      : undefined

  return (
    <div className="rounded-2xl border border-dashed border-[rgba(31,42,55,0.18)] bg-paper px-6 py-14 text-center">
      <ChefHat className="mx-auto mb-4 h-8 w-8 text-ink-soft" aria-hidden />
      <h2 className="font-display text-xl font-bold text-navy">
        {filtered
          ? 'Rien ne correspond, pour l’instant'
          : filters?.mode === 'mois'
            ? 'Personne de libre ce mois-là'
            : 'Personne de libre cette semaine-là'}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-mid">
        {filtered
          ? 'Élargissez vos critères, ou décrivez-nous ce que vous cherchez : un batch cooker vous fera une proposition sur mesure.'
          : suivante
            ? 'Un batch cooker dont la semaine est complète n’apparaît pas ici. Regardez la semaine suivante : il y est probablement.'
            : 'Personne n’est encore en ligne sur cette semaine. Décrivez-nous ce que vous cherchez, nous reviendrons vers vous.'}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {filtered && (
          <button type="button" onClick={onReset} className="btn btn-outline text-xs">
            Réinitialiser les filtres
          </button>
        )}
        {!filtered && suivante && filters && (
          <button
            type="button"
            onClick={() => filters.setSemaine(suivante)}
            className="btn btn-navy text-xs"
          >
            Voir le {semaineCourte(suivante)}
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
