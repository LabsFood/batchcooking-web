import { fieldTarget } from '@/lib/chef/readiness'
import { apiMessage, champMessage } from '@/lib/api/messages'
import { ApiError, fieldErrors } from '@/lib/api/client'
import { reasonText } from '@/lib/reason-codes'
import {
  DISH_LIMITS,
  FREEZER_MONTHS,
  FREE_LIST_LIMITS,
  INGREDIENT_MAX,
  LINK_INVALID_TEXT,
  THAWING_MAX,
  freezerMonthsValid,
  intIn,
  linkValid,
  sentIndexes,
  sentStepIndexes,
} from '@/lib/recipe-fields'
import type { Draft } from './brouillon'

/** Les listes libres du brouillon, avec l'id de leur champ et leur nom dans un message. */
const FREE_LISTS = [
  ['customDiets', 'dish-custom-diets', 'Les autres régimes'],
  ['customAllergens', 'dish-custom-allergens', 'Les autres allergènes'],
  ['equipment', 'dish-equipment', 'Le matériel'],
  ['personalTags', 'dish-tags', 'Les étiquettes personnelles'],
] as const

/**
 * Ce que l'API refuserait (400 ou 422 sur **tout** le plat), champ par champ :
 * l'id du champ à l'écran, et le message à lire dessous. Ce sont les bornes de
 * `dish.dto.ts` et de `RECIPE_LIMITS`. Tant qu'il en reste, rien ne part :
 * l'envoi ferait refuser le plat entier, et toutes les autres saisies avec.
 *
 * Une valeur manquante n'est pas ici : c'est un brouillon, et « Prête » la
 * réclame. Une ligne incomplète non plus : elle ne part pas, et le formulaire
 * le dit à part.
 */
export function fieldProblems(d: Draft): Record<string, string> {
  const out: Record<string, string> = {}
  const tooLong = (id: string, value: string | null | undefined, max: number, what: string) => {
    if ((value ?? '').trim().length > max) out[id] = `${what} tient en ${max} caractères au plus.`
  }
  const wholeIn = (id: string, value: string, min: number, max: number, what: string) => {
    if (value.trim() && !intIn(value, min, max)) out[id] = `${what} : un nombre entier de ${min} à ${max}.`
  }

  tooLong('dish-name', d.name, DISH_LIMITS.name, 'Le nom')
  tooLong('dish-description', d.description, DISH_LIMITS.description, 'La description')
  wholeIn(
    'dish-portions',
    String(d.portions ?? ''),
    DISH_LIMITS.portions.min,
    DISH_LIMITS.portions.max,
    'Les portions',
  )
  wholeIn('dish-prep', String(d.prepMinutes), 0, DISH_LIMITS.minutes, 'Le temps de préparation (en minutes)')
  if (d.cookMinutes != null) {
    wholeIn('dish-cook', String(d.cookMinutes), 0, DISH_LIMITS.minutes, 'Le temps de cuisson (en minutes)')
  }

  for (const [key, id, what] of FREE_LISTS) {
    const { items, length } = FREE_LIST_LIMITS[key]
    const list = d[key] ?? []
    const long = list.find((v) => v.trim().length > length)
    if (list.length > items) out[id] = `${what} : ${items} au plus. Retirez-en ${list.length - items}.`
    else if (long) out[id] = `« ${long} » est trop long : ${length} caractères au plus.`
  }
  if (d.profiles.length > DISH_LIMITS.profiles) {
    out['dish-profiles'] = `${DISH_LIMITS.profiles} profils au plus.`
  }

  d.ingredients.forEach((row, i) => {
    if (!linkValid(row.link)) out[`ingredient-${i}-link`] = LINK_INVALID_TEXT
    tooLong(`ingredient-${i}-name`, row.name, INGREDIENT_MAX.name, 'Le nom de l’ingrédient')
    tooLong(`ingredient-${i}-precision`, row.precision, INGREDIENT_MAX.precision, 'La précision')
    tooLong(`ingredient-${i}-preparation`, row.preparation, INGREDIENT_MAX.preparation, 'La préparation')
    tooLong(`ingredient-${i}-group`, row.group, INGREDIENT_MAX.group, 'Le groupe')
  })
  if (sentIndexes(d.ingredients).length > DISH_LIMITS.ingredients) {
    out.ingredients = `${DISH_LIMITS.ingredients} ingrédients au plus par recette.`
  }

  d.steps.forEach((s, i) => {
    tooLong(`step-${i}-text`, s.text, DISH_LIMITS.stepText, 'Une étape')
    wholeIn(`step-${i}-minutes`, s.minutes, 0, DISH_LIMITS.minutes, 'La durée (en minutes)')
  })
  if (sentStepIndexes(d.steps).length > DISH_LIMITS.steps) {
    out.steps = `${DISH_LIMITS.steps} étapes au plus par recette.`
  }

  wholeIn('reheat-temperature', d.reheatTemperature, 0, DISH_LIMITS.reheatTemperature, 'La température')
  wholeIn('reheat-minutes', d.reheatMinutes, 0, DISH_LIMITS.reheatMinutes, 'La durée (en minutes)')
  tooLong('reheat-container', d.reheatContainer, DISH_LIMITS.container, 'Le contenant')
  tooLong('reheat-note', d.reheatNote, DISH_LIMITS.reheatNote, 'Le texte des consignes')

  wholeIn('storage-days', d.storageDays, 0, DISH_LIMITS.storageDays, 'Les jours de conservation')
  tooLong('storage-container', d.storageContainer, DISH_LIMITS.container, 'Le contenant')
  if (d.storageFreezable === 'yes') {
    if (d.storageMonths.trim() && !freezerMonthsValid(d.storageMonths)) {
      out['storage-months'] = `Les mois de congélation : un nombre entier de ${FREEZER_MONTHS.min} à ${FREEZER_MONTHS.max}.`
    }
    tooLong('storage-thawing', d.storageThawing, THAWING_MAX, 'La décongélation')
  }
  return out
}

/**
 * Un refus de l'API (400 par champ, 422), avec l'envoi refusé : ce qui est parti
 * (`json`) et les clés des lignes et des étapes parties, dans l'ordre de l'API.
 * Ses messages ne s'affichent que tant que l'écran n'a pas changé depuis : une
 * frappe les rend caducs, et les clés ramènent un rang de l'API à sa ligne même
 * si une autre a été retirée entre-temps.
 */
export interface Refusal {
  error: unknown
  json: string
  rowKeys: string[]
  stepKeys: string[]
}

/** Les clés des lignes et des étapes que l'envoi de ce brouillon porte, dans l'ordre de l'API. */
export const sentKeys = (d: Draft) => ({
  rowKeys: sentIndexes(d.ingredients).map((k) => d.ingredients[k].key),
  stepKeys: sentStepIndexes(d.steps).map((k) => d.steps[k].key),
})

/** Les rangs affichés, par rang de l'API ; un trou pour une ligne retirée depuis. */
function shownByKey(keys: string[], list: { key: string }[]): number[] {
  const out: number[] = []
  keys.forEach((key, k) => {
    const i = list.findIndex((x) => x.key === key)
    if (i >= 0) out[k] = i
  })
  return out
}

/**
 * Les messages d'un refus, rangés sous l'id du champ à l'écran (`fieldTarget`).
 * Un champ sans place à l'écran garde son message dans l'en-tête (`apiMessage`).
 */
export function refusedFields(r: Refusal, d: Draft): Record<string, string> {
  const opts = { rows: shownByKey(r.rowKeys, d.ingredients), stepRows: shownByKey(r.stepKeys, d.steps) }
  const out: Record<string, string> = {}
  for (const fe of fieldErrors(r.error)) {
    const id = fieldTarget(fe.field, opts)
    if (id && !out[id]) out[id] = champMessage(fe)
  }
  const body = r.error instanceof ApiError ? (r.error.body as { code?: unknown; limit?: unknown } | null) : null
  if (body?.code === 'LIMIT_REACHED') {
    out[body.limit === 'ingredients' ? 'ingredients' : 'steps'] = reasonText(body) ?? apiMessage(r.error)
  }
  return out
}

/** Les cartes repliables du formulaire, pour ranger chaque alerte dans la sienne. */
export type GroupKey = 'plat' | 'classement' | 'allergenes' | 'recette' | 'conservation'

/** La carte d'un champ, d'après son id à l'écran (celui de `fieldTarget`). */
export function groupOfField(id: string | null): GroupKey | null {
  if (!id) return null
  if (/^(ingredients?|steps?)(-|$)/.test(id)) return 'recette'
  if (/^(reheat|storage)-/.test(id)) return 'conservation'
  if (id === 'confirm-allergens' || id === 'dish-allergens' || id === 'dish-custom-allergens')
    return 'allergenes'
  if (/^dish-(custom-diets|declared-diets|profiles|seasons|tags)$/.test(id)) return 'classement'
  if (id.startsWith('dish-')) return 'plat'
  return null
}

/** « a, b et c ». */
export const enumeration = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`

/** « 14:32 », l'heure du dernier enregistrement automatique. */
export const heure = (date: Date) =>
  date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
