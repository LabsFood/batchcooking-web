import { Info } from 'lucide-react'
import type { PricingRules } from '@/lib/api/bookings'
import { offerEuros, type ServiceOffer } from '@/lib/api/service-offers'
import { eurosExacts, tauxDit } from '@/lib/chef/argent'
import { Skeleton } from '@/components/shared/Skeleton'
import { montantsOffre, pourcent } from './calculs'

/**
 * À côté de la liste : ce qui revient au batch cooker sur une de ses offres, la
 * TVA et la part de Lab’s Food posées en clair, puis ce qui décide de sa place sur la carte.
 */
export function Repartition({
  exemple,
  rules,
  aUneOffreEnLigne,
}: {
  /** L'offre qui sert d'exemple : la première en ligne, sinon la première. */
  exemple: ServiceOffer | undefined
  rules: PricingRules | undefined
  aUneOffreEnLigne: boolean
}) {
  const m = exemple ? montantsOffre(exemple, rules) : null

  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-24">
      {exemple && m && (
        <div className="card-shell rounded-2xl p-5">
          <h2 className="font-display text-base font-bold leading-snug text-navy">
            Sur {offerEuros(m.total)} TTC, ce qui vous revient
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Exemple avec « {exemple.name} »</p>

          {rules && m.prix ? (
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2.5 text-[13px]">
              <dt className="text-ink-mid">Prix de la session</dt>
              <dd className="text-right font-semibold tabular-nums">{offerEuros(m.prestation)}</dd>
              {m.courses > 0 && (
                <>
                  <dt className="text-ink-mid">Forfait courses</dt>
                  <dd className="text-right font-semibold tabular-nums">{offerEuros(m.courses)}</dd>
                </>
              )}
              {m.prix.vatCents > 0 && (
                <>
                  <dt className="text-ink-mid">TVA ({tauxDit(m.prix.vatRateBps)})</dt>
                  <dd className="text-right font-semibold tabular-nums text-ink-mid">
                    − {eurosExacts(m.prix.vatCents)}
                  </dd>
                </>
              )}
              <dt className="text-ink-mid">
                Part Lab’s Food ({pourcent(rules.commissionBps)} % du HT)
              </dt>
              <dd className="text-right font-semibold tabular-nums text-ink-mid">
                − {eurosExacts(m.prix.partCents)}
              </dd>
              <dt className="border-t border-[rgba(31,42,55,0.08)] pt-2.5 font-semibold text-navy">
                Vous encaissez
              </dt>
              <dd className="border-t border-[rgba(31,42,55,0.08)] pt-2.5 text-right text-[15px] font-bold tabular-nums text-mint-ink">
                {eurosExacts(m.prix.netCents)}
              </dd>
            </dl>
          ) : (
            <div role="status" aria-busy="true" className="mt-4 space-y-2.5">
              <span className="sr-only">Chargement de la commission</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}
          {rules && (
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Le client garde {pourcent(10000 - rules.taxCreditBps)} % du prix à sa charge
              après crédit d’impôt.
            </p>
          )}
        </div>
      )}

      <div className="flex items-start gap-3 rounded-2xl bg-mint/45 px-4 py-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-mint-ink" aria-hidden />
        <p className="text-xs leading-relaxed text-mint-ink">
          {aUneOffreEnLigne ? (
            <>
              <strong>Ce qui décide de votre visibilité.</strong> La durée d’une offre
              fixe les créneaux que le client voit dans votre agenda. La carte de la
              semaine vous montre tant qu’il vous reste un créneau entier à la durée de
              votre offre la plus courte : une semaine complète vous en retire, et vous
              revenez la suivante.
            </>
          ) : (
            <>
              <strong>Sans offre en ligne, vous êtes affiché « sur demande ».</strong>{' '}
              Personne ne peut vous réserver sans vous écrire. Mettez une offre en ligne
              et vous devenez réservable : la carte ne vous montrera alors que les
              semaines où il vous reste de la place.
            </>
          )}
        </p>
      </div>
    </aside>
  )
}
