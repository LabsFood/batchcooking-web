'use client'

import { useState } from 'react'
import { useToast } from '@/components/shared/Toaster'
import { useUpdatePlan, type MealPlan } from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { de, fourchette, prenomDe } from '@/lib/client/menu-semaine'
import { Panneau } from './Panneau'

const MIN = 5
const MAX = 1000

/** « Courses ≤ 45 € » : les plats dont les courses dépassent laissent leur place à d'autres. */
export function ChoixBudget({
  plan,
  open,
  onClose,
}: {
  plan: MealPlan
  open: boolean
  onClose: () => void
}) {
  const actuel = plan.groceriesBudget?.maxCents ?? null
  const [saisi, setSaisi] = useState(actuel === null ? '' : String(Math.round(actuel / 100)))
  const maj = useUpdatePlan()
  const toast = useToast()
  const euros = Number(saisi)
  const valide = /^\d+$/.test(saisi.trim()) && euros >= MIN && euros <= MAX
  const prenom = prenomDe(plan.chef.displayName)

  const enregistrer = (groceriesBudgetCents: number | null) =>
    maj.mutate(
      { groceriesBudgetCents },
      {
        onSuccess: (menu) => {
          if (menu.groceriesBudget?.fits === false) {
            toast.info(
              'Aucun menu ne tient dans ce budget',
              `Avec les plats ${de(prenom)}, les courses sont estimées à ${menu.groceriesEstimate ? fourchette(menu.groceriesEstimate) : 'plus'}.`,
            )
          }
          onClose()
        },
        onError: (e) =>
          toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
      },
    )

  return (
    <Panneau
      open={open}
      onClose={onClose}
      title="Un budget pour les courses"
      description={`Nous proposons les plats ${de(prenom)} dont les courses tiennent dedans, d’après ses tickets réels.`}
      footer={
        <div className="flex gap-3">
          {actuel !== null && (
            <button
              type="button"
              className="btn btn-outline"
              disabled={maj.isPending}
              onClick={() => enregistrer(null)}
            >
              Sans limite
            </button>
          )}
          <button
            type="button"
            className="btn btn-amber flex-1"
            disabled={!valide || maj.isPending || euros * 100 === actuel}
            onClick={() => enregistrer(euros * 100)}
          >
            {maj.isPending ? 'Recherche des plats…' : 'Appliquer ce budget'}
          </button>
        </div>
      }
    >
      <label htmlFor="budget-courses" className="mb-1.5 block text-xs font-semibold text-navy">
        Courses de la semaine, au plus
      </label>
      <div className="relative">
        <input
          id="budget-courses"
          inputMode="numeric"
          autoComplete="off"
          value={saisi}
          onChange={(e) => setSaisi(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="45"
          aria-describedby="budget-courses-aide"
          className="input-base pr-10 tabular-nums"
        />
        <span aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-soft">
          €
        </span>
      </div>
      <p id="budget-courses-aide" className="mt-2 text-[13px] leading-relaxed text-ink-soft">
        De {MIN} à {MAX.toLocaleString('fr-FR')} €. C’est une estimation : vous payez le montant du
        ticket, en plus de la session.
      </p>
    </Panneau>
  )
}
