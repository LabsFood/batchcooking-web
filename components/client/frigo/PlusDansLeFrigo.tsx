'use client'

import { Check, Clock } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import type { GoneDish } from '@/lib/api/household'
import { jourCourt, jourMois, joursAvant } from '@/lib/client/jours'

/** Au-delà, le plat n'est plus au frigo de toute façon : il n'y a rien à annuler. */
const JOURS_ANNULER = 7

/** Ce qui est sorti du frigo, mangé ou retiré tout seul : grisé, sur 60 jours. */
export function PlusDansLeFrigo({
  gone,
  occupe,
  onRemettre,
}: {
  gone: GoneDish[]
  occupe: boolean
  onRemettre: (dish: GoneDish) => void
}) {
  const { visibles, ...pages } = useParCinq(gone)
  if (!gone.length) return null
  return (
    <section aria-labelledby="plus-dans-le-frigo" className="space-y-3">
      <h2
        id="plus-dans-le-frigo"
        className="flex items-center gap-1 text-sm font-semibold text-navy"
      >
        Plus dans le frigo
        <InfoPopover label="Quand un plat sort du frigo" className="h-8 w-8">
          Les plats que vous marquez comme mangés. Un plat jamais marqué est retiré tout seul une
          fois sa date passée : à la session suivante, ou 7 jours après. La liste garde les 60
          derniers jours.
        </InfoPopover>
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {visibles.map((dish) => (
          <li
            key={`${dish.bookingId}-${dish.mealId}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-cream-soft/70 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold leading-snug text-ink-soft">
                {dish.name}
              </p>
              <p className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-snug text-ink-soft">
                {dish.reason === 'eaten' ? (
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                ) : (
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                )}
                {dish.reason === 'eaten'
                  ? `Mangé le ${jourCourt(dish.on)}`
                  : `Retiré le ${jourMois(dish.on)} : date dépassée, session du ${jourMois(dish.sessionDay)}`}
              </p>
            </div>
            {dish.reason === 'eaten' && joursAvant(dish.on) >= -JOURS_ANNULER && (
              <button
                type="button"
                disabled={occupe}
                onClick={() => onRemettre(dish)}
                className="hit min-h-10 shrink-0 px-1 text-[13px] font-semibold text-navy underline underline-offset-2 disabled:opacity-50"
              >
                Annuler
                <span className="sr-only"> : remettre {dish.name} dans le frigo</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <Pages {...pages} label="plats sortis du frigo" />
    </section>
  )
}
