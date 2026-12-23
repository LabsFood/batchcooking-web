'use client'

import { useState } from 'react'
import { Users } from 'lucide-react'
import { Stepper } from '@/components/client/reservation/Etapes'
import { useToast } from '@/components/shared/Toaster'
import { useUpdatePlan, type MealPlan } from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { offerEuros, useOfferPrice } from '@/lib/api/service-offers'
import { pluriel } from '@/lib/client/menu-semaine'
import { Panneau } from './Panneau'

/** Pour combien de personnes : les quantités, les courses et le prix suivent. */
export function ChoixPersonnes({
  plan,
  open,
  onClose,
}: {
  plan: MealPlan
  open: boolean
  onClose: () => void
}) {
  const [personnes, setPersonnes] = useState(plan.persons)
  const maj = useUpdatePlan()
  const toast = useToast()
  // Le prix vient de l'API, avant même d'enregistrer : rien ne s'additionne ici.
  const tarif = useOfferPrice(open ? plan.offer.id : undefined, {
    persons: personnes,
    shoppingByClient: !plan.offer.shoppingIncluded,
  })
  const comprises = tarif.data?.rules.includedPersons
  const enPlus = tarif.data?.rules.extraPersonCents ?? 0

  return (
    <Panneau
      open={open}
      onClose={onClose}
      title="Pour combien de personnes ?"
      description="Chaque plat et la liste de courses suivent ce nombre."
      footer={
        <button
          type="button"
          className="btn btn-amber w-full"
          disabled={maj.isPending || personnes === plan.persons}
          onClick={() =>
            maj.mutate(
              { persons: personnes },
              {
                onSuccess: onClose,
                onError: (e) =>
                  toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
              },
            )
          }
        >
          {maj.isPending ? 'Enregistrement…' : `Cuisiner pour ${pluriel(personnes, 'personne')}`}
        </button>
      }
    >
      <Stepper
        label="Personnes"
        Icon={Users}
        value={personnes}
        setValue={setPersonnes}
        min={1}
        max={20}
      />
      {tarif.data && (
        <p className="mt-3 text-[13px] leading-relaxed text-ink-mid" aria-live="polite">
          <span className="font-semibold tabular-nums text-navy">
            {offerEuros(tarif.data.amountTtc)} TTC
          </span>
          , soit {offerEuros(tarif.data.amountAfterTax)} après crédit d’impôt.
          {comprises != null &&
            ` ${pluriel(comprises, 'personne comprise', 'personnes comprises')}${enPlus > 0 ? `, puis ${offerEuros(enPlus)} par personne en plus` : ''}.`}
        </p>
      )}
    </Panneau>
  )
}
