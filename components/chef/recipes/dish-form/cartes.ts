import { COUNTRIES_ALPHA } from '@/lib/chef/countries'
import { fieldTarget, problemText } from '@/lib/chef/readiness'
import { DECLARED_DIETS, refLabel } from '@/lib/api/referentials'
import { STORAGE_METHODS, ingredientStarted, seasonsLine } from '@/lib/recipe-fields'
import { type Problem } from '@/lib/api/chef-catalog'
import { enumeration, type GroupKey, groupOfField } from './controles'
import { type GroupNote } from './Champs'
import type { FicheRecette } from './useFicheRecette'

/** Ce que dit chaque carte repliée : une ligne qui la résume, puis ses alertes. */
export function decrireCartes(f: FicheRecette) {
  const {
    sentRows, stepRows, fieldMsgs, readiness, d, allergenDish, allergens, categories, dish,
    computedDiets, diets, profiles, reheatModes, notLinkedRows, dupRows, lignesIncompletes,
    liensInvalides, reheatNoteMissing, reheatNoteLost, reheatLost, storageIncomplet,
  } = f
  /* ── Les cartes repliées : une ligne qui décrit, puis les alertes ─────────── */

  /** Les alertes d'une carte : champs refusés, puis ce que « Prête » demande, chacun menant à son champ. */
  const notesOf = (section: GroupKey, extra: GroupNote[] = []): GroupNote[] => {
    const fromReadiness = (items: Problem[], tone: GroupNote['tone'], lead: string) =>
      items.flatMap((p) => {
        const target = fieldTarget(p.field, { rows: sentRows, stepRows, code: p.code })
        return groupOfField(target) === section
          ? [{ tone, text: `${lead} : ${problemText(p)}`, target }]
          : []
      })
    return [
      ...Object.entries(fieldMsgs)
        .filter(([id]) => groupOfField(id) === section)
        .map(([id, text]) => ({ tone: 'danger' as const, text, target: id })),
      ...extra,
      ...fromReadiness(readiness?.problems ?? [], 'warning', 'Pour être Prête'),
      ...fromReadiness(readiness?.toPublish ?? [], 'warning', 'Pour publier'),
      ...fromReadiness(readiness?.warnings ?? [], 'info', 'À surveiller'),
    ]
  }
  const lignesRemplies = d.ingredients.filter(ingredientStarted).length
  const etapesRemplies = d.steps.filter((st) => st.text.trim()).length
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
  const allergenLabels = (allergenDish?.allergens ?? []).map(
    (c) => allergens.find((o) => o.code === c)?.label ?? c,
  )
  const summaries: Record<GroupKey, string> = {
    plat: [
      d.name.trim() || 'Sans nom',
      COUNTRIES_ALPHA.find((c) => c.code === d.country)?.label,
      d.category ? refLabel(categories, d.category) : 'place dans le repas à préciser',
      plural(d.portions ?? 4, 'portion'),
      `${d.prepMinutes} min de prépa`,
      d.cookMinutes != null ? `${d.cookMinutes} min de cuisson` : 'cuisson à préciser',
      dish?.imageUrl ? 'avec photo' : 'sans photo',
      d.description?.trim() ? null : 'sans description',
    ]
      .filter(Boolean)
      .join(' · '),
    classement:
      [
        dish?.computedDiets?.length
          ? dish.computedDiets.map((c) => refLabel(computedDiets, c)).join(', ')
          : null,
        d.declaredDiets.length
          ? d.declaredDiets.map((c) => DECLARED_DIETS.find((o) => o.code === c)?.label ?? c).join(', ')
          : null,
        (d.diets ?? []).length + (d.customDiets ?? []).length > 0
          ? [...(d.diets ?? []).map((c) => refLabel(diets, c)), ...(d.customDiets ?? [])].join(', ')
          : null,
        d.profiles.length ? d.profiles.map((c) => refLabel(profiles, c)).join(', ') : null,
        d.seasonsOverride.length
          ? `vos mois : ${seasonsLine(d.seasonsOverride)}`
          : dish?.classification.computedSeasonMonths
            ? `saisons : ${seasonsLine(dish.classification.computedSeasonMonths)}`
            : null,
        d.personalTags.length ? plural(d.personalTags.length, 'étiquette') : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Rien d’indiqué pour l’instant',
    allergenes: !allergenDish
      ? 'Calculés après le premier enregistrement, d’après les ingrédients'
      : [
          allergenDish.allergensNone
            ? 'Aucun des 14 allergènes'
            : allergenLabels.length + (d.customAllergens ?? []).length > 0
              ? [...allergenLabels, ...(d.customAllergens ?? [])].join(', ')
              : 'Aucun allergène calculé pour l’instant',
          allergenDish.allergensVerifiedAt
            ? `confirmés le ${new Date(allergenDish.allergensVerifiedAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}`
            : 'à confirmer',
        ].join(' · '),
    recette: [
      plural(lignesRemplies, 'ingrédient'),
      plural(etapesRemplies, 'étape'),
      d.equipment.length ? `matériel : ${d.equipment.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    conservation: [
      d.reheatModes.length
        ? d.reheatModes.map((c) => refLabel(reheatModes, c)).join(', ')
        : 'Aucun mode de réchauffage',
      [d.reheatTemperature.trim() && `${d.reheatTemperature.trim()} °C`, d.reheatMinutes.trim() && `${d.reheatMinutes.trim()} min`]
        .filter(Boolean)
        .join(', ') || null,
      d.storageMethod
        ? `${STORAGE_METHODS.find((m) => m.code === d.storageMethod)?.label ?? d.storageMethod}${d.storageDays.trim() ? `, ${d.storageDays.trim()} j` : ''}`
        : 'conservation à préciser',
      d.storageFreezable === 'yes'
        ? `se congèle${d.storageMonths.trim() ? ` ${d.storageMonths.trim()} mois` : ''}`
        : d.storageFreezable === 'no'
          ? 'ne se congèle pas'
          : null,
    ]
      .filter(Boolean)
      .join(' · '),
  }
  const recetteNotes: GroupNote[] = [
    ...(notLinkedRows.length > 0
      ? [{ tone: 'danger' as const, text: `${plural(notLinkedRows.length, 'ligne')} à relier à la liste commune.` }]
      : []),
    ...(dupRows.length > 0
      ? [{ tone: 'danger' as const, text: 'Le même ingrédient est sur plusieurs lignes : à fusionner.' }]
      : []),
    ...(lignesIncompletes > 0
      ? [{ tone: 'warning' as const, text: `${plural(lignesIncompletes, 'ligne')} incomplète${lignesIncompletes > 1 ? 's' : ''}, non enregistrée${lignesIncompletes > 1 ? 's' : ''}.` }]
      : []),
    ...(liensInvalides > 0
      ? [{ tone: 'danger' as const, text: `${plural(liensInvalides, 'lien')} à corriger ou à vider.` }]
      : []),
  ]
  const conservationNotes: GroupNote[] = [
    ...(reheatNoteMissing
      ? [{ tone: 'warning' as const, text: 'Les consignes de réchauffage manquent.', target: 'reheat-note' }]
      : []),
    ...(reheatNoteLost
      ? [{ tone: 'warning' as const, text: `Sans mode coché, ${enumeration(reheatLost)} ne s’enregistre${reheatLost.length > 1 || reheatLost[0] === 'les consignes' ? 'nt' : ''} pas.`, target: 'reheat-modes' }]
      : []),
    ...(storageIncomplet
      ? [{ tone: 'warning' as const, text: 'La conservation demande un lieu et un nombre de jours.', target: 'storage-method' }]
      : []),
  ]
  // Un plat neuf n'a rien à résumer : sa première carte s'ouvre.
  const blank = !dish && !d.name.trim()

  return { notesOf, summaries, recetteNotes, conservationNotes, blank }
}
