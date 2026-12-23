'use client'

import { AlertTriangle, Check, Plus } from 'lucide-react'
import {
  allergenesEnConflit,
  allergenesInconnus,
  type AllergiesDeclarees,
} from '@/lib/allergenes'
import type { WeekDish } from '@/lib/api/menus'
import { refLabel, useAllergens, useRecipeProfiles } from '@/lib/api/referentials'
import { REGULATED_ALLERGENS } from '@/lib/recipe-fields'
import { countryLabel } from '@/lib/chef/countries'
import { DIET_LABEL, TRACES_DIETS, TRACES_NOTE, TRACES_PHRASE } from './regimes'
import { DishThumb } from './Avatar'

export function DishRow({
  dish,
  selected,
  disabled,
  onToggle,
  dietLabel,
  allergies,
}: {
  dish: WeekDish
  selected: boolean
  disabled: boolean
  onToggle: () => void
  dietLabel: (code: string) => string
  /** Ce que le client connecté a déclaré ; `null` : visiteur, ou pas encore lu. */
  allergies: AllergiesDeclarees | null
}) {
  const profiles = useRecipeProfiles()
  // Le repli des quatorze : un client lit « Lait », jamais le code `milk`.
  const allergenList = useAllergens(REGULATED_ALLERGENS)
  const conditional = new Set(dish.conditionalAllergens ?? [])
  // Les allergènes hors des quatorze (le sarrasin) : un client allergique doit les lire aussi.
  const allergenes = [
    ...dish.allergens.map(
      (code) =>
        refLabel(allergenList, code) +
        (conditional.has(code) ? ' (si l’ingrédient facultatif est utilisé)' : ''),
    ),
    ...(dish.customAllergens ?? []),
  ]
  // Dit dès le choix du plat, sans bloquer (29/11) : il réserve peut-être pour un autre.
  const enConflit = allergies
    ? allergenesEnConflit(dish, allergies).map((a) => refLabel(allergenList, a))
    : []
  // Recettes §4.8 : les régimes calculés d'après les ingrédients quand le calcul
  // se fait, sinon ceux indiqués par le batch cooker ; puis ceux qu'il déclare
  // (halal, casher), puis les profils. « Sans gluten » et « sans lactose »
  // d'abord : le plafond ne doit pas les couper.
  const regimes = [...(dish.computedDiets ?? dish.diets), ...(dish.declaredDiets ?? [])]
    .sort((a, b) => Number(TRACES_DIETS.has(b)) - Number(TRACES_DIETS.has(a)))
    .slice(0, 3)
  const profils = (dish.profiles ?? []).slice(0, 2)
  // Dites une seule fois sous les étiquettes (retour du 03/12), jamais supprimées.
  const notes = [
    ...(dish.computedDiets?.length ? ['Régimes selon les produits achetés.'] : []),
    ...(regimes.some((tag) => TRACES_DIETS.has(tag)) ? [`* ${TRACES_PHRASE}.`] : []),
  ]
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={selected}
        className={`flex h-full w-full flex-col gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
          selected
            ? 'border-terra bg-[rgba(243,156,18,0.08)]'
            : disabled
              ? 'cursor-not-allowed border-[rgba(31,42,55,0.08)] opacity-45'
              : 'border-[rgba(31,42,55,0.08)] bg-paper hover:border-[rgba(31,42,55,0.2)]'
        }`}
      >
        <span className="flex gap-3">
          <DishThumb dish={dish} className="h-20 w-20 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="font-display text-base font-bold leading-tight text-navy">
                {dish.name}
              </span>
              <span
                aria-hidden
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  selected ? 'bg-terra text-white' : 'bg-cream-soft text-navy'
                }`}
              >
                {selected ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
              </span>
            </span>
            {/* Retour de recette du 26/11 : le client ne voit pas les portions de la
                recette ; il choisit les siennes à la réservation. */}
            {countryLabel(dish.country) && (
              <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                {countryLabel(dish.country)}
              </span>
            )}
            {/* L'allergène est une information de sécurité : il passe avant les
                régimes, en clair, et l'absence déclarée se dit aussi. */}
            {allergenes.length > 0 ? (
              <span className="mt-1 block text-[13px] leading-snug text-red-700">
                <span className="font-semibold">
                  Allergène{allergenes.length > 1 ? 's' : ''} :
                </span>{' '}
                {allergenes.join(', ')}
              </span>
            ) : dish.allergensNone ? (
              <span className="mt-1 flex items-center gap-1 text-[13px] font-semibold leading-snug text-mint-ink">
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} aria-hidden />
                Sans allergène déclaré
              </span>
            ) : allergenesInconnus(dish) ? (
              // « Inconnu » n'est pas « aucun » (cahier du 23/12) : ne rien écrire le laissait croire.
              <span className="mt-1 block text-[13px] font-semibold leading-snug text-amber-ink">
                Allergènes inconnus : demandez au batch cooker
              </span>
            ) : null}
          </span>
        </span>

        {enConflit.length > 0 && (
          <span className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold leading-snug text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Vous avez déclaré cette allergie : {enConflit.join(', ')}
          </span>
        )}

        {(regimes.length > 0 || profils.length > 0) && (
          <span className="flex flex-wrap items-center gap-1.5">
            {regimes.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-cream-soft px-2 py-0.5 text-xs text-navy"
              >
                {DIET_LABEL[tag] ?? dietLabel(tag)}
                {TRACES_DIETS.has(tag) && (
                  <>
                    <span aria-hidden>*</span>
                    <span className="sr-only">, {TRACES_NOTE}</span>
                  </>
                )}
              </span>
            ))}
            {/* Retour de recette du 26/11 : le client ne voit pas la saisonnalité d'un plat. */}
            {profils.map((code) => (
              <span
                key={code}
                className="rounded-full bg-amber-soft/60 px-2 py-0.5 text-xs text-[#8B6200]"
              >
                {refLabel(profiles, code)}
              </span>
            ))}
          </span>
        )}

        {/* Toute la carte est un bouton : pas de popover à l'intérieur. */}
        {notes.length > 0 && (
          <span className="block text-xs leading-relaxed text-ink-soft">{notes.join(' ')}</span>
        )}
      </button>
    </li>
  )
}
