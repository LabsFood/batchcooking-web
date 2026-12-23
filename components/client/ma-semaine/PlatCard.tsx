'use client'

import { AlertTriangle, RefreshCw, X } from 'lucide-react'
import { DishThumb } from '@/components/menu/Avatar'
import type { DishProblem, PlanItem } from '@/lib/api/meal-plan'
import { fourchette } from '@/lib/client/menu-semaine'

const PROBLEME: Record<DishProblem, string> = {
  allergen_conflict: 'Contient un allergène de votre foyer. Remplacez-le pour réserver.',
  allergens_unverified:
    'Les allergènes de ce plat ne sont pas encore vérifiés. Remplacez-le pour réserver.',
  unavailable: 'Ce plat n’est plus proposé. Remplacez-le pour réserver.',
}

/** Un plat du menu : sa photo, son jour, ce qu'il y a dedans, et les deux gestes possibles. */
export function PlatCard({
  item,
  occupe,
  onRemplacer,
  onRetirer,
}: {
  item: PlanItem
  /** Un changement est en route : les deux boutons attendent. */
  occupe: boolean
  onRemplacer: () => void
  onRetirer: () => void
}) {
  const { dish, day, problem } = item
  return (
    <li className="panel flex overflow-hidden">
      <DishThumb dish={dish} className="w-[6.75rem] shrink-0 self-stretch sm:w-40" />
      <div className="min-w-0 flex-1 p-3 sm:p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-amber-ink">
          Plat {item.position + 1}
          {day && ` · ${day}`}
        </p>
        <h2 className="mt-1 font-display text-base font-bold leading-snug text-navy">
          {dish.name}
        </h2>
        {dish.mainIngredients.length > 0 && (
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">
            {dish.mainIngredients
              .map((nom, i) => (i === 0 ? nom : nom.charAt(0).toLowerCase() + nom.slice(1)))
              .join(', ')}
          </p>
        )}
        {item.reason && !problem && (
          <p className="mt-0.5 text-[13px] leading-relaxed text-mint-ink">{item.reason}</p>
        )}
        {dish.groceriesEstimate && !problem && (
          <p className="mt-1 flex justify-between gap-3 text-[13px] text-ink-mid">
            <span>Courses ≈</span>
            <span className="font-semibold tabular-nums text-navy">
              {fourchette(dish.groceriesEstimate)}
            </span>
          </p>
        )}
        {problem && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium leading-relaxed text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {PROBLEME[problem]}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRemplacer}
            disabled={occupe}
            aria-label={`Remplacer ${dish.name}`}
            className="btn btn-outline !border-navy !px-3 text-[13px]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Remplacer
          </button>
          <button
            type="button"
            onClick={onRetirer}
            disabled={occupe}
            aria-label={`Retirer ${dish.name}`}
            className="btn btn-outline !px-3 text-[13px] !text-ink-mid"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Retirer
          </button>
        </div>
      </div>
    </li>
  )
}
