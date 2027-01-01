'use client'

import { useId, useState, type ReactNode } from 'react'
import { ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Le total montré dans la barre. `apresCredit` seulement avec l'avance immédiate ; sinon
 * `avant` est ce que le client paie, et `credit` ce que les impôts lui rendent ensuite.
 */
export type TotalResa = { apresCredit: string | null; avant: string | null; credit?: string | null; quand: string | null }

/**
 * Sur téléphone : le total et le bouton restent sous le pouce, juste au-dessus
 * de la navigation de l'espace. « Voir le détail » déplie le récapitulatif.
 */
export function BarreTotal({
  total,
  recap,
  cta,
}: {
  total: TotalResa
  recap: ReactNode
  cta: ReactNode
}) {
  const [ouvert, setOuvert] = useState(false)
  const panneau = useId()
  const principal = total.apresCredit ?? total.avant
  const sousLigne = [
    !total.apresCredit && total.credit ? `puis ${total.credit} de crédit d’impôt` : null,
    total.apresCredit && total.avant ? `${total.avant} avant déduction` : null,
    total.quand,
  ].filter((m): m is string => !!m)

  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-4 border-t border-[rgba(31,42,55,0.1)] bg-paper px-4 pb-4 pt-3 shadow-[0_-8px_24px_-16px_rgba(31,42,55,0.3)] sm:-mx-6 sm:px-6 lg:hidden">
      {ouvert && (
        <div id={panneau} className="-mx-1 mb-3 max-h-[55vh] overflow-y-auto">
          {recap}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-controls={ouvert ? panneau : undefined}
        className="flex w-full items-center justify-between gap-3 pb-2.5 text-left"
      >
        <span className="min-w-0">
          {principal ? (
            <>
              <span className="font-display text-xl font-bold tabular-nums text-amber-prix">
                {principal}
              </span>
              {total.apresCredit && (
                <span className="ml-1.5 text-xs font-semibold text-navy">après crédit d’impôt</span>
              )}
            </>
          ) : (
            <span className="text-sm font-semibold text-navy">Votre réservation</span>
          )}
          {/* Chaque morceau reste entier : la ligne se coupe entre eux, jamais dans « 9 h – 12 h ». */}
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
            {sousLigne.length > 0
              ? sousLigne.map((morceau, i) => (
                  <span key={morceau}>
                    {i > 0 && ' · '}
                    <span className="whitespace-nowrap">{morceau}</span>
                  </span>
                ))
              : 'Choisissez un jour et un créneau'}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-ink">
          {ouvert ? 'Masquer' : 'Voir le détail'}
          <ChevronUp
            className={cn('h-4 w-4 transition-transform', ouvert && 'rotate-180')}
            aria-hidden
          />
        </span>
      </button>
      {cta}
    </div>
  )
}
