import { ApiError } from '@/lib/api/client'
import {
  REGULATED_ALLERGENS,
  cleanIngredients,
  cleanReheating,
  cleanSteps,
  cleanStorage,
  ingredientStarted,
  isRegulatedAllergen,
  mergeSavedRows,
  mergeSavedSteps,
  reheatModesOf,
  sameJson,
  toRow,
  toStepRow,
  type IngredientRow,
  type StepRow,
} from '@/lib/recipe-fields'
import type { Dish, DishInput } from '@/lib/api/chef-catalog'

/* ─────────────────────────────────────────────────────────────────────────────
   Écriture d'un plat.

   Quatre règles viennent de l'API et tiennent tout le formulaire :

   - les régimes et les allergènes se prennent dans les référentiels ; ce qui
     n'y est pas va dans les listes libres, pas dans un champ texte perdu ;
   - « aucun allergène » est une déclaration, pas une absence de saisie, et ne
     se combine avec aucun allergène coché. C'est ce qui permet de distinguer
     « vérifié, il n'y en a pas » de « pas encore rempli » ;
   - une ligne d'ingrédient exige ses quatre champs (nom, quantité, unité,
     rayon) et la conservation exige ses deux valeurs. Incomplètes, elles font
     refuser **tout le plat** : l'écran les écarte et le dit, au lieu de laisser
     tomber un 422 sur un formulaire rempli ;
   - la photo s'envoie en trois temps et a besoin de l'identifiant du plat.
     À la création il n'y en a pas encore : on le dit, et le champ s'ouvre
     dès le premier enregistrement.

   Module Recettes, lot 2 : la fiche est « Prête » quand l'API ne trouve plus
   rien à redire (§4.11). Tant qu'elle ne l'est pas, le brouillon s'enregistre
   tout seul ; une fois Prête, chaque enregistrement crée une version (R6), donc
   il ne se fait plus qu'au bouton.

   Seuls le nom et le temps de préparation sont exigés pour enregistrer un
   brouillon : on n'oblige personne à tout écrire d'un trait.
   ───────────────────────────────────────────────────────────────────────────── */

export type Draft = DishInput & {
  ingredients: IngredientRow[]
  steps: StepRow[]
  equipment: string[]
  declaredDiets: string[]
  profiles: string[]
  personalTags: string[]
  seasonsOverride: number[]
  reheatModes: string[]
  reheatTemperature: string
  reheatMinutes: string
  reheatNote: string
  reheatContainer: string
  storageMethod: string
  storageDays: string
  storageContainer: string
  /** Oui, non, ou rien de choisi : une fiche ancienne ne dit rien, et ce n'est pas « non ». */
  storageFreezable: '' | 'yes' | 'no'
  storageMonths: string
  storageThawing: string
}

/** Les groupes de lignes d'un `422 DUPLICATE_INGREDIENT_LINE`, ou null pour toute autre erreur. */
export function duplicateLines(error: unknown): number[][] | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null
  const body = error.body as { code?: string; lines?: unknown } | null
  if (body?.code !== 'DUPLICATE_INGREDIENT_LINE' || !Array.isArray(body.lines)) return null
  return body.lines.filter(Array.isArray).map((g: unknown[]) => g.filter((n): n is number => typeof n === 'number'))
}

/** Sans casse, sans accents ni ligature : « oeufs » est « Œufs ». */
export const normalise = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\u0153/g, 'oe')
    .replace(/\u00e6/g, 'ae')

/**
 * Les allergènes que le brouillon envoie comme « ajoutés » : ceux que le chef a
 * ajoutés, plus tout code de `allergens` que les ingrédients n'expliquent pas
 * (déclaré à la main avant le calcul). Sans cela, ce code serait caché puis
 * effacé par le deuxième enregistrement. Comme l'API (`legacyDeclaredAllergens`),
 * une saisie libre n'explique rien.
 *
 * Seuls les quatorze partent, dans l'ordre de l'annexe : l'API refuse tout autre
 * code (400). Un code ancien reste affiché, en lecture seule, et l'API le garde
 * à chaque enregistrement (R22).
 */
function seedAdded(dish: Dish | null): string[] {
  if (!dish) return []
  const explained = new Set(Object.keys(dish.allergenSources ?? {}))
  const seeded = new Set([
    ...(dish.addedAllergens ?? []),
    ...(dish.allergens ?? []).filter((c) => !explained.has(c)),
  ])
  return REGULATED_ALLERGENS.map((a) => a.code).filter((c) => seeded.has(c))
}

/** Les codes hors des quatorze qu'un plat porte encore : affichés, jamais envoyés. */
export const legacyCodes = (dish: Dish | null): string[] =>
  [...new Set([...(dish?.allergens ?? []), ...(dish?.addedAllergens ?? [])])].filter(
    (c) => !isRegulatedAllergen(c),
  )

export function toDraft(dish: Dish | null): Draft {
  const reheating = dish?.recipe?.reheating
  return {
    name: dish?.name ?? '',
    description: dish?.description ?? '',
    country: dish?.country ?? '',
    category: dish?.category ?? 'main',
    portions: dish?.portions ?? 4,
    prepMinutes: dish?.prepMinutes ?? 20,
    cookMinutes: dish?.cookMinutes ?? null,
    difficulty: dish?.difficulty ?? 'easy',
    diets: dish?.diets ?? [],
    customDiets: dish?.customDiets ?? [],
    addedAllergens: seedAdded(dish),
    customAllergens: dish?.customAllergens ?? [],
    equipment: dish?.equipment ?? [],
    declaredDiets: dish?.declaredDiets ?? [],
    profiles: dish?.profiles ?? [],
    personalTags: dish?.personalTags ?? [],
    seasonsOverride: dish?.classification?.seasonsOverride ?? [],
    ingredients: (dish?.recipe?.ingredients ?? []).map(toRow),
    steps: (dish?.recipe?.steps ?? []).map(toStepRow),
    reheatModes: reheatModesOf(reheating),
    reheatTemperature: reheating?.temperature?.toString() ?? '',
    reheatMinutes: reheating?.minutes?.toString() ?? '',
    reheatNote: reheating?.note ?? '',
    reheatContainer: reheating?.container ?? '',
    // Un plat neuf part de « Réfrigérateur, 3 jours » : le cas courant, que le chef corrige au besoin.
    storageMethod: dish ? (dish.recipe?.storage?.method ?? '') : 'fridge',
    storageDays: dish ? (dish.recipe?.storage?.days?.toString() ?? '') : '3',
    storageContainer: dish?.recipe?.storage?.container ?? '',
    storageFreezable:
      dish?.recipe?.storage?.freezable === undefined
        ? ''
        : dish.recipe.storage.freezable
          ? 'yes'
          : 'no',
    // Congelable sans durée (fiche ancienne ou import) : 3 mois proposés, comme au choix de « Oui ».
    storageMonths:
      dish?.recipe?.storage?.freezerMonths?.toString() ??
      (dish?.recipe?.storage?.freezable === true ? '3' : ''),
    storageThawing: dish?.recipe?.storage?.thawing ?? '',
  }
}

/**
 * Ce que la fiche enregistrée porte déjà de sa recette : des lignes ou des
 * étapes (`lines`), seulement un réchauffage ou une conservation (`aftercare`),
 * ou rien (`none`).
 */
export type StoredRecipe = 'lines' | 'aftercare' | 'none'

/** Le réchauffage et la conservation du brouillon, tels qu'ils partent (null : rien à envoyer). */
function aftercareOf(d: Draft) {
  return {
    reheating: cleanReheating({
      modes: d.reheatModes,
      temperature: d.reheatTemperature,
      minutes: d.reheatMinutes,
      note: d.reheatNote,
      container: d.reheatContainer,
    }),
    storage: cleanStorage({
      method: d.storageMethod,
      days: d.storageDays,
      container: d.storageContainer,
      freezable: d.storageFreezable,
      freezerMonths: d.storageMonths,
      thawing: d.storageThawing,
    }),
  }
}

/**
 * Ce que la fiche enregistrée porte de sa recette. Le réchauffage et la
 * conservation comptent tels que le formulaire les relit : un reste ancien
 * qu'il n'enverrait pas (des consignes sans mode) ne déclenche rien, et
 * n'est donc jamais effacé sans que le chef y touche.
 */
export function storedRecipe(dish: Dish | null): StoredRecipe {
  if (!dish?.recipe) return 'none'
  if (dish.recipe.ingredients.length > 0 || dish.recipe.steps.length > 0) return 'lines'
  const care = aftercareOf(toDraft(dish))
  return care.reheating || care.storage ? 'aftercare' : 'none'
}

/**
 * Ce que l'API reçoit. `had` : ce que la fiche enregistrée porte déjà.
 *
 * - Des lignes ou des étapes, toutes vidées par le chef (R24) : on envoie une
 *   recette vide, et non `null`. `null` veut dire « ne touchez pas à la
 *   recette », et les anciennes lignes resteraient. Une ligne en cours de
 *   saisie, pas encore prête, n'est pas un vidage : on n'efface pas une recette
 *   sur une saisie à moitié faite.
 * - Aucune ligne enregistrée : une recette vide n'efface rien. Le réchauffage et
 *   la conservation partent donc seuls, dès qu'ils disent quelque chose (ou pour
 *   s'effacer, s'ils étaient enregistrés). Sans cela, écrits avant le premier
 *   ingrédient, ils ne partaient jamais, et la fiche se disait enregistrée.
 * - Un plat neuf, sans rien de tout cela : `null`.
 */
export function toPayload(d: Draft, had: StoredRecipe = 'none'): DishInput {
  const ingredients = cleanIngredients(d.ingredients)
  const steps = cleanSteps(d.steps)
  const { reheating, storage } = aftercareOf(d)
  const hasRecipe = ingredients.length > 0 || steps.length > 0
  const emptied =
    had === 'lines' &&
    !hasRecipe &&
    !d.ingredients.some(ingredientStarted) &&
    d.steps.every((s) => !s.text.trim())
  const aftercareOnly =
    had !== 'lines' &&
    !hasRecipe &&
    (reheating !== null || storage !== null || had === 'aftercare')

  return {
    name: d.name.trim(),
    description: d.description?.trim() || null,
    country: d.country || null,
    category: d.category || null,
    portions: d.portions,
    prepMinutes: d.prepMinutes,
    cookMinutes: d.cookMinutes ?? null,
    difficulty: d.difficulty ?? null,
    diets: d.diets,
    customDiets: d.customDiets,
    // Jamais `allergens` ni `allergensNone` : l'API les calcule et refuse (400) de les recevoir.
    // Ni un code hors des quatorze : refusé lui aussi, et l'API le garde de son côté (R22).
    addedAllergens: (d.addedAllergens ?? []).filter(isRegulatedAllergen),
    customAllergens: d.customAllergens ?? [],
    equipment: d.equipment,
    declaredDiets: d.declaredDiets,
    profiles: d.profiles,
    personalTags: d.personalTags,
    seasonsOverride: d.seasonsOverride,
    recipe: hasRecipe || emptied || aftercareOnly ? { ingredients, steps, reheating, storage } : null,
  }
}

/** Les champs du brouillon qui partent tels quels, sous leur propre nom. */
const PLAIN_KEYS = [
  'name',
  'description',
  'country',
  'category',
  'portions',
  'prepMinutes',
  'cookMinutes',
  'difficulty',
  'diets',
  'customDiets',
  'addedAllergens',
  'customAllergens',
  'equipment',
  'declaredDiets',
  'profiles',
  'personalTags',
  'seasonsOverride',
] as const satisfies readonly (keyof DishInput & keyof Draft)[]

/**
 * Ce qu'un enregistrement réussi change au brouillon (R23) : uniquement ce que
 * l'API a normalisé. Le brouillon n'est jamais remplacé par la réponse.
 *
 * - `current` est le brouillon à l'écran, `sent` celui qui est parti, `res` la
 *   fiche que l'API a enregistrée.
 * - Par clé de ce qui s'envoie : la valeur de l'API n'est prise que si elle
 *   diffère de ce qu'on a envoyé, et sur un champ que le chef n'a pas touché
 *   depuis l'envoi. Une chaîne rendue sans ses blancs (« Poulet » pour
 *   « Poulet ») garde donc sa saisie.
 * - Les lignes et les étapes sont appariées par leur clé (`mergeSavedRows`,
 *   `mergeSavedSteps`) ; celles qui ne sont pas parties restent où elles sont.
 * - Ce qui n'est pas parti (réchauffage sans mode, conservation sans lieu ni
 *   jours, choix « Congelable », lien invalide) n'a pas de valeur côté API à
 *   comparer : la saisie reste.
 *
 * Sans modification entre l'envoi et la réponse, `toPayload` du résultat égale
 * celui de la fiche enregistrée : l'enregistrement automatique ne repart pas.
 */
export function mergeSaved(current: Draft, sent: Draft, res: Dish, hadSent: StoredRecipe): Draft {
  const back = toDraft(res)
  const sentP = toPayload(sent, hadSent)
  // Une recette vidée (ou sans ligne) revient sans ligne : on la lit quand même, pour reprendre réchauffage et conservation.
  const backP = toPayload(back, 'lines')
  const next: Draft = { ...current }
  const take = <K extends keyof Draft>(k: K, sentValue: unknown, savedValue: unknown) => {
    if (!sameJson(sentValue, savedValue) && sameJson(current[k], sent[k])) next[k] = back[k]
  }

  for (const k of PLAIN_KEYS) take(k, sentP[k], backP[k])

  // Sans recette envoyée (ni ligne, ni étape, ni réchauffage, ni conservation), l'API n'y a pas touché : rien à reprendre.
  const sentRecipe = sentP.recipe
  const savedRecipe = backP.recipe
  if (sentRecipe && savedRecipe) {
    next.ingredients = mergeSavedRows(
      current.ingredients,
      sent.ingredients,
      res.recipe?.ingredients ?? [],
    )
    next.steps = mergeSavedSteps(current.steps, sent.steps, res.recipe?.steps ?? [])

    const rs = sentRecipe.reheating ?? null
    const rb = savedRecipe.reheating ?? null
    take('reheatModes', rs?.modes, rb?.modes)
    take('reheatTemperature', rs?.temperature, rb?.temperature)
    take('reheatMinutes', rs?.minutes, rb?.minutes)
    take('reheatNote', rs?.note, rb?.note)
    take('reheatContainer', rs?.container, rb?.container)

    const ss = sentRecipe.storage ?? null
    const sb = savedRecipe.storage ?? null
    take('storageMethod', ss?.method, sb?.method)
    take('storageDays', ss?.days, sb?.days)
    take('storageContainer', ss?.container, sb?.container)
    take('storageFreezable', ss?.freezable, sb?.freezable)
    take('storageMonths', ss?.freezerMonths, sb?.freezerMonths)
    take('storageThawing', ss?.thawing, sb?.thawing)
  }
  return next
}

/** Le plat neuf tel qu'il s'ouvre : ce qui en diffère est une saisie à ne pas perdre. */
export const EMPTY_DISH_JSON = JSON.stringify(toPayload(toDraft(null)))
