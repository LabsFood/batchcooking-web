'use client'

import { DishThumb } from '@/components/menu/Avatar'
import { Panneau } from '@/components/client/ma-semaine/Panneau'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { allergenesEnConflit, allergenesInconnus, type AllergiesDeclarees } from '@/lib/allergenes'
import type { WeekDish } from '@/lib/api/menus'
import { refLabel, useAllergens } from '@/lib/api/referentials'
import { REGULATED_ALLERGENS } from '@/lib/recipe-fields'

/** Un autre plat du même batch cooker, cinq par cinq ; l'allergène déclaré est dit avant le choix. */
export function RemplacerPlat({
  nom,
  prenom,
  plats,
  allergies,
  onChoisir,
  onClose,
}: {
  /** Le plat à remplacer ; `null` pour en ajouter un. */
  nom: string | null
  prenom: string
  /** `null` tant que la carte n'est pas lue. */
  plats: WeekDish[] | null
  allergies: AllergiesDeclarees | null
  onChoisir: (mealId: string) => void
  onClose: () => void
}) {
  const liste = useAllergens(REGULATED_ALLERGENS)
  const { visibles, ...pages } = useParCinq(plats ?? [])

  return (
    <Panneau
      open
      onClose={onClose}
      title={nom ? `À la place de ${nom}` : 'Choisir un plat'}
      description={`Les autres plats de ${prenom}.`}
      footer={pages.pages > 1 ? <Pages {...pages} label="plats" /> : undefined}
    >
      {!plats ? (
        <SkeletonGroup className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[4.5rem] rounded-xl" />
          ))}
        </SkeletonGroup>
      ) : plats.length === 0 ? (
        <p className="py-6 text-center text-sm leading-relaxed text-ink-mid">
          {prenom} n’a pas d’autre plat à proposer pour le moment.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line-strong)]">
          {visibles.map((plat) => {
            const conflit = allergies
              ? allergenesEnConflit(plat, allergies).map((a) => refLabel(liste, a))
              : []
            return (
              <li key={plat.id}>
                <button
                  type="button"
                  onClick={() => onChoisir(plat.id)}
                  className="flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-cream-soft"
                >
                  <DishThumb dish={plat} className="h-14 w-14 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[15px] font-bold leading-snug text-navy">
                      {plat.name}
                    </span>
                    {conflit.length > 0 ? (
                      <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-red-700">
                        Vous avez déclaré cette allergie : {conflit.join(', ')}
                      </span>
                    ) : allergenesInconnus(plat) ? (
                      <span className="mt-0.5 block text-[13px] leading-snug text-amber-ink">
                        Allergènes inconnus : demandez à {prenom}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold text-amber-ink">Choisir</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Panneau>
  )
}
