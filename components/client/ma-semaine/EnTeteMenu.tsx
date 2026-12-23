'use client'

import { useState } from 'react'
import { AlertTriangle, Check, ShoppingBasket } from 'lucide-react'
import type { MealPlan } from '@/lib/api/meal-plan'
import { enumere, fourchette, de, jourLong, pluriel, prenomDe } from '@/lib/client/menu-semaine'
import { ChoixBatchCooker } from './ChoixBatchCooker'
import { ChoixBudget } from './ChoixBudget'
import { ChoixPersonnes } from './ChoixPersonnes'
import { Preferences } from './Preferences'

type Reglage = 'chef' | 'personnes' | 'budget' | 'preferences'

const PUCE =
  'inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors'
const PUCE_CLAIRE = `${PUCE} border-[var(--line-strong)] bg-paper text-navy hover:bg-cream-soft`
const PUCE_MARINE = `${PUCE} border-navy bg-navy text-white hover:bg-navy-mid`

/** Au-dessus des plats : la semaine, ce qui règle le menu, et ce qui a été vérifié. */
export function EnTeteMenu({ plan }: { plan: MealPlan }) {
  const [ouvert, setOuvert] = useState<Reglage | null>(null)
  const prenom = prenomDe(plan.chef.displayName)
  const budget = plan.groceriesBudget
  const fermer = () => setOuvert(null)

  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-relaxed text-ink-mid">
        Semaine du {jourLong(plan.weekStart)}, cuisiné chez vous par {prenom}.
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={PUCE_MARINE} onClick={() => setOuvert('chef')}>
          {pluriel(plan.offer.mealsIncluded ?? plan.items.length, 'plat')}
        </button>
        <button type="button" className={PUCE_CLAIRE} onClick={() => setOuvert('personnes')}>
          {pluriel(plan.persons, 'personne')}
        </button>
        {/* Sans tickets passés, aucune estimation : le budget ne se propose pas. */}
        {(plan.groceriesEstimate || budget) && (
          <button
            type="button"
            className={budget ? PUCE_MARINE : PUCE_CLAIRE}
            onClick={() => setOuvert('budget')}
          >
            {budget
              ? `Courses ≤ ${Math.round(budget.maxCents / 100).toLocaleString('fr-FR')} €`
              : 'Budget courses'}
          </button>
        )}
        <button type="button" className={PUCE_CLAIRE} onClick={() => setOuvert('preferences')}>
          Préférences
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-paper p-3.5 shadow-[var(--shadow-card)]">
        <PhotoChef nom={plan.chef.displayName} url={plan.chef.avatarUrl} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-navy">
            {[plan.chef.displayName, plan.chef.city].filter(Boolean).join(' · ')}
          </p>
          <p className="text-[13px] leading-snug text-ink-mid">
            Offre « {plan.offer.name} »
            {plan.offer.mealsIncluded ? `, ${pluriel(plan.offer.mealsIncluded, 'plat')}` : ''}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline shrink-0 underline underline-offset-2"
          onClick={() => setOuvert('chef')}
        >
          Changer
        </button>
      </div>

      <Verifications plan={plan} onDeclarer={() => setOuvert('preferences')} />

      {plan.groceriesEstimate && (
        <div className="panel p-4">
          <p className="flex items-center gap-2 text-sm text-ink-mid">
            <ShoppingBasket className="h-4 w-4 shrink-0" aria-hidden />
            <span className="flex-1">Courses estimées pour la semaine</span>
            <span className="font-semibold tabular-nums text-navy">
              {fourchette(plan.groceriesEstimate)}
            </span>
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            {budget?.fits === false
              ? `Aucun menu ${de(prenom)} ne tient dans votre budget de ${Math.round(budget.maxCents / 100)} €. `
              : ''}
            D’après les tickets réels des sessions {de(prenom)}. Payées sur ticket, en plus de la
            session.
          </p>
        </div>
      )}

      {/* Remontés à chaque ouverture : ils repartent du menu tel qu'il est. */}
      {ouvert === 'chef' && (
        <ChoixBatchCooker plan={plan} semaine={plan.weekStart} open onClose={fermer} />
      )}
      {ouvert === 'personnes' && <ChoixPersonnes plan={plan} open onClose={fermer} />}
      {ouvert === 'budget' && <ChoixBudget plan={plan} open onClose={fermer} />}
      {ouvert === 'preferences' && <Preferences plan={plan} open onClose={fermer} />}
    </div>
  )
}

export function PhotoChef({ nom, url }: { nom: string; url: string | null }) {
  const [casse, setCasse] = useState(false)
  if (url && !casse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        onError={() => setCasse(true)}
        className="h-11 w-11 shrink-0 rounded-full object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-soft font-display text-base font-bold text-amber-ink"
    >
      {nom.charAt(0).toUpperCase()}
    </span>
  )
}

/** Vert seulement quand chaque plat a été vérifié ; jamais « respecté » par défaut. */
function Verifications({ plan, onDeclarer }: { plan: MealPlan; onDeclarer: () => void }) {
  const { allergies } = plan
  if (!allergies.declared) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber/50 bg-[var(--warn-soft)] p-4">
        <p className="min-w-0 flex-1 basis-56 text-sm leading-relaxed text-navy">
          Quelqu’un a-t-il une allergie chez vous ? Répondez une fois : vos menus sont ensuite
          vérifiés à chaque plat.
        </p>
        <button type="button" className="btn btn-navy" onClick={onDeclarer}>
          Répondre
        </button>
      </div>
    )
  }
  if (allergies.respected) {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-[13px] font-semibold leading-snug text-mint-ink">
        <Check className="h-4 w-4 shrink-0" aria-hidden />
        {allergies.labels.length
          ? `Allergies du foyer respectées : ${enumere(allergies.labels)}`
          : 'Aucune allergie déclarée'}
      </p>
    )
  }
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-2xl bg-red-50 p-3.5 text-sm leading-relaxed text-red-700"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      Un plat ne convient plus à votre foyer. Remplacez-le pour pouvoir réserver.
    </p>
  )
}
