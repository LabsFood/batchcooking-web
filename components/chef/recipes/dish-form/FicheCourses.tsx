'use client'

import { useState } from 'react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useAisles } from '@/lib/api/referentials'
import { displayQuantity, aisleLabel, scaledQty } from '@/lib/recipe-fields'
import type { Ingredient } from '@/lib/api/chef-catalog'

// ── La fiche de courses du plat (MajorD, 01/12) ─────────────────────────────

/**
 * La fiche de courses du plat, créée avec la recette : ses ingrédients rangés par
 * rayon, au prorata d'un nombre de personnes (1 personne = 1 portion). C'est elle
 * que chaque prestation additionne aux fiches des autres plats. Les quantités
 * fixes ne bougent pas.
 */
export function FicheCourses({ ingredients, base }: { ingredients: Ingredient[]; base: number }) {
  const aisles = useAisles()
  const [pour, setPour] = useState('')
  const n = Number(pour) > 0 ? Number(pour) : base
  if (ingredients.length === 0) return null

  const ordre = aisles.map((a) => a.code)
  const rayons = new Map<string, Ingredient[]>()
  for (const i of ingredients) {
    const code = i.aisle || 'autres'
    rayons.set(code, [...(rayons.get(code) ?? []), i])
  }
  const groupes = [...rayons.entries()].sort(
    ([a], [b]) =>
      (ordre.indexOf(a) < 0 ? 99 : ordre.indexOf(a)) - (ordre.indexOf(b) < 0 ? 99 : ordre.indexOf(b)),
  )

  return (
    <div className="mt-4 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-white px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1 font-display text-[15px] font-bold text-navy">
          Fiche de courses du plat
          <InfoPopover label="D’où vient la fiche de courses ?">
            Elle se crée avec la recette, rangée par rayon. Dans une prestation, les
            fiches des plats choisis s’additionnent, au prorata des personnes réservées.
            Rien n’est arrondi avant l’affichage, et les pièces passent à l’unité
            supérieure.
          </InfoPopover>
        </p>
        <label className="flex items-center gap-2 text-[13px] font-semibold text-navy">
          Pour
          <input
            type="number"
            min={1}
            step={1}
            value={pour}
            onChange={(e) => setPour(e.target.value)}
            placeholder={String(base)}
            aria-label="Nombre de personnes"
            className="input-base w-20 py-1.5"
          />
          personne{n > 1 ? 's' : ''}
        </label>
      </div>
      {groupes.map(([code, lignes]) => (
        <div key={code} className="mt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-ink">
            {aisleLabel(code, aisles) ?? 'Autres'}
          </p>
          <ul className="mt-1 divide-y divide-[rgba(31,42,55,0.06)]">
            {lignes.map((i, k) => (
              <li
                key={`${i.name}-${k}`}
                className="flex items-baseline justify-between gap-3 py-1.5 text-[13px]"
              >
                <span className="font-semibold text-navy">{i.name}</span>
                <span className="shrink-0 tabular-nums text-ink-mid">
                  {displayQuantity(scaledQty(i, base, n), i.unit)}
                  {i.fixedQuantity && <span className="ml-1.5 text-ink-soft">(fixe)</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {n !== base && (
        <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
          Vérifiez les temps de cuisson et la taille des ustensiles : ils ne suivent pas
          les quantités.
        </p>
      )}
    </div>
  )
}
