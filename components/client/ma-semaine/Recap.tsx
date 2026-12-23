'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import type { MealPlan } from '@/lib/api/meal-plan'
import { offerEuros } from '@/lib/api/service-offers'
import { fourchette, pluriel, prenomDe } from '@/lib/client/menu-semaine'

const taux = (bps: number) => `${(bps / 100).toLocaleString('fr-FR')} %`

/** Les montants du menu, tels que la réservation les facturera. */
export function RecapMontants({ plan }: { plan: MealPlan }) {
  const { price } = plan
  const credit = price.ttcCents
    ? Math.round((1 - price.afterTaxCreditCents / price.ttcCents) * 100)
    : 0
  const lignes: [string, string][] = [
    ['Prestation HT', offerEuros(price.htCents)],
    [`TVA ${taux(price.vatRateBps)}`, offerEuros(price.vatCents)],
    ['Total TTC', offerEuros(price.ttcCents)],
    [`Après crédit d’impôt de ${credit} %`, offerEuros(price.afterTaxCreditCents)],
    [
      'Courses',
      !plan.offer.shoppingIncluded
        ? 'faites par vous'
        : plan.groceriesEstimate
          ? `≈ ${fourchette(plan.groceriesEstimate)}, sur ticket`
          : 'sur ticket, en plus',
    ],
  ]
  return (
    <dl className="space-y-1 text-[13px]">
      {lignes.map(([titre, valeur]) => (
        <div key={titre} className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-mid">{titre}</dt>
          <dd className="font-semibold tabular-nums text-navy">{valeur}</dd>
        </div>
      ))}
    </dl>
  )
}

/** « 4 plats · 150,00 € TTC », le détail derrière un ⓘ : la barre du bas, sur téléphone. */
export function LignePrix({ plan }: { plan: MealPlan }) {
  const { price } = plan
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-mid">
      <span className="font-semibold tabular-nums text-navy">
        {pluriel(plan.items.length, 'plat')} · {offerEuros(price.ttcCents)} TTC
      </span>
      <span className="tabular-nums">
        · {offerEuros(price.afterTaxCreditCents)} après crédit
      </span>
      <InfoPopover label="Le détail du prix">
        {offerEuros(price.htCents)} HT + {offerEuros(price.vatCents)} de TVA ({taux(price.vatRateBps)}
        ), pour {pluriel(plan.persons, 'personne')}. Le crédit d’impôt est déduit ensuite. Le prix
        est fixé par {prenomDe(plan.chef.displayName)}.
        {plan.offer.shoppingIncluded && ' Les courses se paient en plus, sur ticket.'}
      </InfoPopover>
    </p>
  )
}
