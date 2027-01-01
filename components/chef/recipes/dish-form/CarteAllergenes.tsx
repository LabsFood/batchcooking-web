'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { FREE_LIST_LIMITS } from '@/lib/recipe-fields'
import { normalise, storedRecipe, toDraft, toPayload } from './brouillon'
import { FreeList, Group } from './Champs'
import { AddedAllergens, AllergenCheck, RecipeAllergens } from './Allergenes'
import type { Fiche } from './types'

/** Les allergènes, calculés puis confirmés. */
export function CarteAllergenes({ f }: { f: Fiche }) {
  const {
    summaries, notesOf, allergenDish, allergens, d, toggle, fieldMsgs, customAllergen,
    setCustomAllergen, setCustomAllergenError, set, customAllergenError, dirty, lignesIncompletes,
    liensInvalides, conflict, lockVersion, setLockVersion, setBaseline, setConflictSeen,
    setNotLinked,
  } = f
  return (
    <Group
      title="Allergènes"
      summary={summaries.allergenes}
      notes={notesOf('allergenes')}
      hint="Les quatorze allergènes réglementaires. C’est ce que lit un client allergique."
    >
      <div id="dish-allergens" className="space-y-4">
        <RecipeAllergens
          dish={allergenDish}
          options={allergens}
          rows={d.ingredients}
        />

        <AddedAllergens
          options={allergens}
          dish={allergenDish}
          added={d.addedAllergens ?? []}
          onToggle={(c) => toggle('addedAllergens', c)}
        />

        <div>
          <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
            Autre
            <InfoPopover label="Quand utiliser « Autre » ?">
              Pour un allergène qui n’est pas parmi les quatorze (le sarrasin, par
              exemple). Un des quatorze se coche plus haut : il n’est pas accepté ici.
            </InfoPopover>
          </p>
          <FreeList
            id="dish-custom-allergens"
            limits={FREE_LIST_LIMITS.customAllergens}
            problem={fieldMsgs['dish-custom-allergens']}
            value={customAllergen}
            onChange={(v) => {
              setCustomAllergen(v)
              setCustomAllergenError(null)
            }}
            items={d.customAllergens ?? []}
            onAdd={(v) => {
              const known = allergens.find(
                (o) => normalise(o.label) === normalise(v) || normalise(o.code) === normalise(v),
              )
              if (known) {
                setCustomAllergenError(
                  `« ${known.label} » fait partie des quatorze : cochez-le plus haut.`,
                )
                return false
              }
              set('customAllergens', [...(d.customAllergens ?? []), v])
            }}
            onRemove={(v) =>
              set('customAllergens', (d.customAllergens ?? []).filter((x) => x !== v))
            }
            placeholder="Autre allergène (ex. sarrasin)"
          />
          {customAllergenError && (
            <p role="alert" className="mt-1 text-xs text-red-700">
              {customAllergenError}
            </p>
          )}
        </div>

        {allergenDish && (
          <AllergenCheck
            dish={allergenDish}
            dirty={dirty}
            incompleteRows={lignesIncompletes}
            badLinks={liensInvalides}
            locked={conflict}
            lockVersion={lockVersion}
            onConfirmed={(res) => {
              setLockVersion(res.lockVersion)
              // La liste relue arrive après : la confirmation s'affiche déjà.
              setBaseline({
                lock: res.lockVersion,
                json: JSON.stringify(toPayload(toDraft(res), storedRecipe(res))),
                had: storedRecipe(res),
                dish: res,
              })
            }}
            onConflict={() => setConflictSeen(true)}
            onNotLinked={setNotLinked}
          />
        )}
      </div>
    </Group>
  )
}
