'use client'

import { useId } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { displayQuantity, TO_TASTE } from '@/lib/recipe-fields'
import { enPartie } from '@/lib/courses/partage'
import type { MissionLine } from '@/lib/api/bookings'
import { useIngredientSearch } from '@/lib/api/chef-catalog'

/**
 * Le nom d'une ligne, avec les suggestions de la liste d'ingrédients : en
 * choisissant une entrée, le rayon suit. Un nom libre reste permis (l'API ne
 * relie pas la ligne à un ingrédient).
 */
function IngredientNameInput({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (name: string, aisle?: string) => void
}) {
  const listId = useId()
  const found = useIngredientSearch(value).data ?? []
  return (
    <>
      <input
        value={value}
        list={listId}
        autoComplete="off"
        onChange={(e) => {
          const name = e.target.value
          const hit = found.find((x) => x.name.toLowerCase() === name.trim().toLowerCase())
          onChange(name, hit?.aisle ?? undefined)
        }}
        aria-label={label}
        className="input-base min-w-32 flex-1 py-2"
      />
      <datalist id={listId}>
        {found.map((x) => (
          <option key={x.id} value={x.name} />
        ))}
      </datalist>
    </>
  )
}

/** Une ligne de la liste, avec son rayon. */
export type LigneCourses = MissionLine & { aisle: string }

/** Ce que l'API exige d'une ligne pour l'enregistrer. */
export const estComplete = (l: LigneCourses) =>
  Boolean(l.name.trim() && Number.isFinite(l.qty) && l.unit.trim() && l.aisle.trim())

/** La ligne qu'on modifie, champs ouverts. « Valider » la referme ; l'envoi reste au bouton du bas. */
export function LigneOuverte({
  ligne: l,
  rang,
  units,
  aisles,
  onChange,
  onRetirer,
  onFermer,
}: {
  ligne: LigneCourses
  rang: number
  units: { code: string; label: string }[]
  aisles: { code: string; label: string }[]
  onChange: (patch: Partial<LigneCourses>) => void
  onRetirer: () => void
  onFermer: () => void
}) {
  return (
    <div className="my-2 rounded-xl bg-cream-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full sm:w-auto sm:min-w-48 sm:flex-1">
          <IngredientNameInput
            value={l.name}
            label={`Produit ${rang + 1}`}
            onChange={(name, aisle) => onChange(aisle ? { name, aisle } : { name })}
          />
        </div>
        {l.unit === TO_TASTE ? (
          <span className="px-1 text-xs leading-tight text-ink-soft">sans quantité</span>
        ) : (
          <input
            type="number"
            step="any"
            min={0}
            value={Number.isFinite(l.qty) ? l.qty : ''}
            // Vidé, le champ n'est pas « 0 » : la ligne redevient à compléter.
            onChange={(e) =>
              onChange({ qty: e.target.value === '' ? Number.NaN : Number(e.target.value) })
            }
            aria-label={`Quantité de ${l.name || 'la ligne'}`}
            className="input-base w-24 shrink-0 py-2"
          />
        )}
        <select
          value={l.unit}
          onChange={(e) =>
            onChange({
              unit: e.target.value,
              // « selon le goût » n'a pas de nombre : l'API le lit comme zéro.
              ...(e.target.value === TO_TASTE
                ? { qty: 0 }
                : // En quittant « selon le goût », la quantité repart vide : pas un « 0 » affiché.
                  l.unit === TO_TASTE
                  ? { qty: Number.NaN }
                  : {}),
            })
          }
          aria-label={`Unité de ${l.name || 'la ligne'}`}
          className="input-base w-28 shrink-0 py-2"
        >
          <option value="">Unité</option>
          {units.map((u) => (
            <option key={u.code} value={u.code}>
              {u.label}
            </option>
          ))}
        </select>
        <select
          value={l.aisle}
          onChange={(e) => onChange({ aisle: e.target.value })}
          aria-label={`Rayon de ${l.name || 'la ligne'}`}
          className="input-base w-full shrink-0 py-2 sm:w-52"
        >
          <option value="">Rayon</option>
          {aisles.map((a) => (
            <option key={a.code} value={a.code}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      {enPartie(l) && (
        <p className="mt-2 text-xs text-ink-mid">
          Quantité totale des recettes : le client en a déjà{' '}
          {displayQuantity(l.haveQty ?? 0, l.unit)}. Si vous la changez, il devra vérifier la ligne
          à nouveau.
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-mid">
          <input
            type="checkbox"
            checked={!!l.providedByChef}
            onChange={(e) => onChange({ providedByChef: e.target.checked })}
            className="h-4 w-4 accent-navy"
          />
          J’apporte ce produit
        </label>
        <button
          type="button"
          onClick={onRetirer}
          className="btn ml-auto px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Retirer
        </button>
        <button type="button" onClick={onFermer} className="btn btn-navy px-3 py-1.5 text-xs">
          <Check className="h-4 w-4" aria-hidden /> Valider
        </button>
      </div>
    </div>
  )
}
