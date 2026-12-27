'use client'

import { Flame, Refrigerator } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { Skeleton } from '@/components/shared/Skeleton'
import { apiMessage } from '@/lib/api/messages'
import { useConservation, type Booking, type ConservationDish } from '@/lib/api/bookings'
import { useReheatModes } from '@/lib/api/referentials'
import { REHEAT_MODES, reheatingLine, storageLine } from '@/lib/recipe-fields'

/* ─────────────────────────────────────────────────────────────────────────────
   Conservation et réchauffage (06/12, N° 10).

   Ce que disent les fiches des recettes, plat par plat : c’est ce que lit le
   client. La date « à manger avant » n’est plus choisie par le batch cooker :
   l’API la calcule (jour de la session + jours au réfrigérateur de la recette).
   Pour changer ce que lit le client, on modifie la recette.
   ───────────────────────────────────────────────────────────────────────────── */

export function ConservationCard({
  booking,
  onFiche,
}: {
  booking: Booking
  onFiche: (dish: { dishId: string; nom: string }) => void
}) {
  const sheet = useConservation(booking.id)
  const modes = useReheatModes(REHEAT_MODES)

  return (
    <Card
      title="Conservation et réchauffage"
      action={
        <span className="rounded-full bg-cream-soft px-2.5 py-1 text-[11px] font-semibold text-ink-mid">
          Lecture seule
        </span>
      }
    >
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Repris des fiches de vos recettes : c’est ce que le client lit. Pour le changer,
        modifiez la recette.
      </p>
      {sheet.isPending ? (
        <Skeleton className="mt-3 h-24 rounded-2xl" />
      ) : sheet.isLoadingError || !sheet.data ? (
        <p className="mt-3 text-sm text-ink-mid">
          {apiMessage(sheet.error, 'Les fiches de conservation n’ont pas pu être lues.')}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[rgba(31,42,55,0.07)]">
          {(sheet.data.dishes ?? []).map((dish) => (
            <Plat key={dish.mealId} dish={dish} modes={modes} onFiche={onFiche} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function Plat({
  dish,
  modes,
  onFiche,
}: {
  dish: ConservationDish
  modes: { code: string; label: string }[]
  onFiche: (dish: { dishId: string; nom: string }) => void
}) {
  const conservation = storageLine(
    dish.storage?.method
      ? {
          method: dish.storage.method,
          days: dish.storage.days ?? 0,
          container: dish.storage.container ?? null,
        }
      : undefined,
  )
  const rechauffage = reheatingLine(dish.reheating ?? undefined, modes)

  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-navy">{dish.name}</p>
        <p className="mt-1.5 flex items-start gap-2 text-[13px] leading-relaxed text-ink-mid">
          <Refrigerator className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy" aria-hidden />
          <span className="sr-only">Conservation : </span>
          {conservation ?? 'Conservation non précisée sur la fiche.'}
        </p>
        <p className="mt-1 flex items-start gap-2 text-[13px] leading-relaxed text-ink-mid">
          <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
          <span className="sr-only">Réchauffage : </span>
          {rechauffage ?? 'Réchauffage non précisé sur la fiche.'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onFiche({ dishId: dish.mealId, nom: dish.name })}
        className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-amber-ink hover:bg-amber-soft/40"
      >
        Fiche recette
      </button>
    </li>
  )
}
