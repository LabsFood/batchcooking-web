'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { DishThumb } from '@/components/menu/Avatar'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import {
  useAddDish,
  useAlternatives,
  useReplaceDish,
  type MealPlan,
  type PlanItem,
} from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { de, prenomDe } from '@/lib/client/menu-semaine'
import { Panneau } from './Panneau'

const PAR_PAGE = 5

/**
 * Les autres plats du même batch cooker, le plus adapté d'abord. L'API ne rend que
 * ceux qui conviennent au foyer : aucun plat avec un allergène déclaré n'arrive ici.
 */
export function AutresPlats({
  plan,
  item,
  open,
  onClose,
}: {
  plan: MealPlan
  /** Le plat à remplacer ; `null` pour en ajouter un. */
  item: PlanItem | null
  open: boolean
  onClose: () => void
}) {
  const plats = useAlternatives(item?.id ?? null, open)
  const remplacer = useReplaceDish()
  const ajouter = useAddDish()
  const toast = useToast()
  const [page, setPage] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null)
  const prenom = prenomDe(plan.chef.displayName)
  const tous = plats.data?.data ?? []
  const visibles = tous.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE)
  const occupe = remplacer.isPending || ajouter.isPending

  const fermer = () => {
    setPage(0)
    onClose()
  }

  const prendre = (mealId: string) => {
    setChoisi(mealId)
    const suite = {
      onSuccess: fermer,
      onError: (e: unknown) =>
        toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
    }
    if (item) remplacer.mutate({ itemId: item.id, mealId }, suite)
    else ajouter.mutate({ mealId }, suite)
  }

  return (
    <Panneau
      open={open}
      onClose={fermer}
      title={item ? `À la place de ${item.dish.name}` : 'Choisir un plat'}
      description={`D’autres plats ${de(prenom)} qui conviennent à votre foyer.`}
      footer={
        tous.length > PAR_PAGE ? (
          <button
            type="button"
            className="btn btn-outline w-full"
            onClick={() => setPage((p) => ((p + 1) * PAR_PAGE >= tous.length ? 0 : p + 1))}
          >
            {(page + 1) * PAR_PAGE >= tous.length ? 'Revenir aux premiers' : 'Voir d’autres plats'}
          </button>
        ) : undefined
      }
    >
      {plats.isPending ? (
        <SkeletonGroup className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[4.5rem] rounded-xl" />
          ))}
        </SkeletonGroup>
      ) : plats.isLoadingError ? (
        <div className="py-6 text-center">
          <p className="text-sm text-ink-mid">{apiMessage(plats.error, 'Les plats n’arrivent pas.')}</p>
          <button type="button" className="btn btn-outline mt-4" onClick={() => plats.refetch()}>
            Réessayer
          </button>
        </div>
      ) : tous.length === 0 ? (
        <p className="py-6 text-center text-sm leading-relaxed text-ink-mid">
          {prenom} n’a pas d’autre plat qui convienne à votre foyer. Vous pouvez garder celui-ci, ou
          changer de batch cooker.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line-strong)]">
          {visibles.map((plat) => (
            <li key={plat.id}>
              <button
                type="button"
                disabled={occupe}
                onClick={() => prendre(plat.id)}
                className="flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-cream-soft disabled:opacity-55"
              >
                <DishThumb dish={plat} className="h-14 w-14 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] font-bold leading-snug text-navy">
                    {plat.name}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-ink-soft">
                    {plat.mainIngredients.join(', ')}
                  </span>
                </span>
                {occupe && choisi === plat.id ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-navy" aria-hidden />
                ) : (
                  <span className="shrink-0 text-[13px] font-semibold text-amber-ink">Choisir</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panneau>
  )
}
