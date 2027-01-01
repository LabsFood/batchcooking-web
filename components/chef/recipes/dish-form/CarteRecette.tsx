'use client'

import { cleanIngredients } from '@/lib/recipe-fields'
import { Group, Note } from './Champs'
import { IngredientRows } from './Ingredients'
import { FicheCourses } from './FicheCourses'
import { StepRows } from './Etapes'
import type { Fiche } from './types'

/** La recette : ingrédients, étapes, matériel. */
export function CarteRecette({ f }: { f: Fiche }) {
  const {
    summaries, notesOf, recetteNotes, d, editRows, dupRows, notLinkedRows, fieldMsgs,
    lignesIncompletes, liensInvalides, setD,
  } = f
  return (
    <Group
      title="Recette"
      summary={summaries.recette}
      notes={notesOf('recette', recetteNotes)}
      hint="Elle sert à la liste de courses, groupée par rayon, et à la fiche que vous suivez chez le client."
    >
      <IngredientRows
        value={d.ingredients}
        onEdit={editRows}
        duplicates={dupRows}
        unlinked={notLinkedRows}
        problems={fieldMsgs}
      />
      {notLinkedRows.length > 0 && (
        <Note>
          La confirmation des allergènes est refusée : les lignes en rouge ne sont pas
          reliées à la liste commune. Choisissez l’ingrédient dans les suggestions, ou
          créez-le.
        </Note>
      )}
      {dupRows.length > 0 && (
        <Note>
          Le même ingrédient est sur plusieurs lignes (en rouge) : l’enregistrement
          est refusé tant qu’elles ne sont pas fusionnées en une seule.
        </Note>
      )}
      {lignesIncompletes > 0 && (
        <Note>
          {lignesIncompletes === 1
            ? 'Une ligne est incomplète : elle ne sera pas enregistrée. Il faut le nom, la quantité et l’unité.'
            : `${lignesIncompletes} lignes sont incomplètes : elles ne seront pas enregistrées. Il faut le nom, la quantité et l’unité.`}
        </Note>
      )}
      {liensInvalides > 0 && (
        <Note>
          {liensInvalides === 1
            ? 'Un lien n’est pas une adresse complète (https://exemple.fr/…) : corrigez-le ou videz-le, la fiche ne s’enregistre pas d’ici là.'
            : `${liensInvalides} liens ne sont pas des adresses complètes (https://exemple.fr/…) : corrigez-les ou videz-les, la fiche ne s’enregistre pas d’ici là.`}
        </Note>
      )}

      <FicheCourses
        ingredients={cleanIngredients(d.ingredients)}
        base={d.portions ?? 4}
      />

      <StepRows
        value={d.steps}
        problems={fieldMsgs}
        onEdit={(fn) => setD((p) => ({ ...p, steps: fn(p.steps) }))}
      />
    </Group>
  )
}
