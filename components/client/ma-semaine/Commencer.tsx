'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { useStartPlan, type LastSession } from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { jourLong, pluriel, prenomDe } from '@/lib/client/menu-semaine'
import { ChoixBatchCooker } from './ChoixBatchCooker'
import { PhotoChef } from './EnTeteMenu'

/** Aucun menu en cours : on repart du dernier batch cooker, ou on en choisit un. */
export function Commencer({ derniere }: { derniere: LastSession | null }) {
  const [choix, setChoix] = useState(false)
  const commencer = useStartPlan()
  const toast = useToast()
  const prenom = derniere ? prenomDe(derniere.chef.displayName) : null

  return (
    <div className="panel mx-auto max-w-xl p-6 sm:p-8">
      <h2 className="font-display text-xl font-bold leading-snug text-navy">
        Votre menu se prépare tout seul
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-mid">
        Choisissez un batch cooker : nous remplissons la semaine avec ses plats, en respectant vos
        allergies et vos goûts. Vous changez ce que vous voulez, puis vous réservez.
      </p>

      {derniere && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-cream-soft p-3.5">
          <PhotoChef nom={derniere.chef.displayName} url={derniere.chef.avatarUrl} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-navy">
              {[derniere.chef.displayName, derniere.chef.city].filter(Boolean).join(' · ')}
            </p>
            <p className="text-[13px] leading-snug text-ink-mid">
              Votre session du {jourLong(derniere.startsAt)}, offre « {derniere.offer.name} »
              {derniere.offer.mealsIncluded
                ? `, ${pluriel(derniere.offer.mealsIncluded, 'plat')}`
                : ''}
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {derniere && (
          <button
            type="button"
            className="btn btn-amber"
            disabled={commencer.isPending}
            onClick={() =>
              commencer.mutate(
                { serviceOfferId: derniere.offer.id },
                {
                  onError: (e) =>
                    toast.error(
                      'Le menu n’a pas pu être préparé',
                      apiMessage(e, 'Réessayez dans un instant.'),
                    ),
                },
              )
            }
          >
            {commencer.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Préparer mon menu avec {prenom}
          </button>
        )}
        <button
          type="button"
          className={derniere ? 'btn btn-outline' : 'btn btn-amber'}
          onClick={() => setChoix(true)}
        >
          {derniere ? 'Un autre batch cooker' : 'Choisir un batch cooker'}
        </button>
      </div>
      {choix && <ChoixBatchCooker plan={null} open onClose={() => setChoix(false)} />}
    </div>
  )
}
