'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MessageCircle, Plus } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { useRemoveDish, type MealPlan, type PlanItem } from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { manque, pluriel } from '@/lib/client/menu-semaine'
import { AutresPlats } from './AutresPlats'
import { EnTeteMenu } from './EnTeteMenu'
import { PlatCard } from './PlatCard'
import { BarreBasse } from '@/components/shared/BarreBasse'
import { LignePrix, RecapMontants } from './Recap'

export function MenuSemaine({ plan }: { plan: MealPlan }) {
  const router = useRouter()
  const toast = useToast()
  const retirer = useRemoveDish()
  /** Le plat à remplacer, `null` pour en ajouter un, `undefined` : rien d'ouvert. */
  const [change, setChange] = useState<PlanItem | null | undefined>(undefined)
  const blocage = manque(plan)
  const libre = plan.offer.mealsIncluded === null && plan.items.length < 14

  const actions = (
    <div className="flex gap-3 lg:flex-col-reverse">
      <Link href="/espace-client/ma-semaine/assistant" className="btn btn-outline !border-navy">
        <MessageCircle className="h-4 w-4" aria-hidden />
        Assistant
      </Link>
      <button
        type="button"
        className="btn btn-amber flex-1 lg:flex-none"
        disabled={!plan.ready}
        onClick={() => router.push('/espace-client/ma-semaine/courses')}
      >
        {blocage ?? 'Valider mon menu'}
      </button>
    </div>
  )

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
      <div className="space-y-4">
        <EnTeteMenu plan={plan} />
        <ul className="space-y-3">
          {plan.items.map((item) => (
            <PlatCard
              key={item.id}
              item={item}
              occupe={retirer.isPending}
              onRemplacer={() => setChange(item)}
              onRetirer={() =>
                retirer.mutate(item.id, {
                  onError: (e) =>
                    toast.error(
                      'Le plat est toujours au menu',
                      apiMessage(e, 'Réessayez dans un instant.'),
                    ),
                })
              }
            />
          ))}
        </ul>
        {(plan.missing > 0 || libre) && (
          <button
            type="button"
            onClick={() => setChange(null)}
            className="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[rgba(31,42,55,0.28)] bg-paper/60 px-4 text-sm font-semibold text-navy transition-colors hover:bg-paper"
          >
            <Plus className="h-4 w-4" aria-hidden />
            {plan.missing > 0
              ? `Choisir ${plan.missing > 1 ? `les ${plan.missing} plats qui manquent` : 'le plat qui manque'}`
              : 'Ajouter un plat'}
          </button>
        )}
      </div>

      <aside className="panel sticky top-28 hidden space-y-5 p-6 lg:block">
        <h2 className="panel-title">Votre menu</h2>
        <RecapMontants plan={plan} />
        {actions}
      </aside>

      <BarreBasse className="space-y-3">
        <LignePrix plan={plan} />
        {actions}
      </BarreBasse>

      {change !== undefined && (
        <AutresPlats plan={plan} item={change} open onClose={() => setChange(undefined)} />
      )}
    </div>
  )
}
