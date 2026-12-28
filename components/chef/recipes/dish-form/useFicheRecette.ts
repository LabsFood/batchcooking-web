'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { liveReadiness } from '@/lib/chef/readiness'
import {
  useAllergens,
  useComputedDiets,
  useDiets,
  useDishCategories,
  useRecipeProfiles,
  useReheatModes,
} from '@/lib/api/referentials'
import { apiMessage } from '@/lib/api/messages'
import {
  REGULATED_ALLERGENS,
  REHEAT_MODES,
  ingredientReady,
  ingredientStarted,
  linkValid,
  sentIndexes,
  sentStepIndexes,
  shownGroups,
  shownRows,
  type IngredientRow,
} from '@/lib/recipe-fields'
import { type Dish, type DishInput } from '@/lib/api/chef-catalog'
import {
  type Draft,
  duplicateLines,
  mergeSaved,
  storedRecipe,
  type StoredRecipe,
  toDraft,
  toPayload,
} from './brouillon'
import { fieldProblems, type Refusal, refusedFields, sentKeys } from './controles'
import { AUTOSAVE_DELAY, isConflict, isTransient, RETRY_DELAYS } from './erreurs-api'
import { invalidProps } from './Champs'

export interface DishFormProps {
  /** Plat existant, ou null pour une création. */
  dish: Dish | null
  /** Le nom de départ d'une création : une idée d'Artemis à écrire soi-même. */
  nom?: string
  /** Le nom du plat dont celui-ci est la copie (§5.4), s'il est encore là. */
  variantOfName?: string | null
  /**
   * L'enregistrement voulu. Pour un plat existant, renvoie la fiche enregistrée :
   * le formulaire en reprend la version et ce que l'API a normalisé, même si la
   * page le quitte ensuite (sinon la liste relue ferait croire à un conflit).
   */
  onSave: (input: DishInput) => void | Promise<Dish>
  /** Enregistre le brouillon sans quitter la page (plat existant, pas encore Prête). */
  onAutosave?: (input: DishInput) => Promise<Dish>
  /** Relit le plat (liste à jour) pour repartir de la dernière version ; null s'il n'existe plus. */
  onReload?: () => Promise<Dish | null>
  saving: boolean
  error: string | null
  /** L'erreur brute du dernier enregistrement : un doublon de lignes y est lu. */
  saveError?: unknown
  backHref: string
}

/**
 * L'état de la fiche recette : le brouillon, son enregistrement (automatique ou voulu),
 * les conflits de version, et ce que l'API a refusé, champ par champ.
 */
export function useFicheRecette(props: DishFormProps) {
  const { dish, nom, onAutosave, onReload, saving, saveError } = props
  const [d, setD] = useState<Draft>(() => ({ ...toDraft(dish), ...(nom ? { name: nom } : {}) }))
  const [customDiet, setCustomDiet] = useState('')
  const [customAllergen, setCustomAllergen] = useState('')
  const [equipment, setEquipment] = useState('')
  const [personalTag, setPersonalTag] = useState('')
  const [autosaved, setAutosaved] = useState<Date | null>(null)
  const [autosaveFailed, setAutosaveFailed] = useState(false)
  const [autosaveError, setAutosaveError] = useState<unknown>(null)
  /** L'erreur de doublon que l'on a cessé d'afficher, parce que les lignes ont changé. */
  const [dupDismissed, setDupDismissed] = useState<unknown>(null)
  /** La version lue avec la fiche, renvoyée à chaque enregistrement et mise à jour par chaque réponse. */
  const [lockVersion, setLockVersion] = useState<number | undefined>(dish?.lockVersion)
  const [conflictSeen, setConflictSeen] = useState(false)
  /** L'erreur 409 d'un enregistrement voulu que « Recharger » a réglée : elle ne rouvre pas le bandeau. */
  const [conflictDismissed, setConflictDismissed] = useState<unknown>(null)
  const [reloading, setReloading] = useState(false)
  /** Un enregistrement automatique part : un autre en même temps porterait une version périmée. */
  const [autosaving, setAutosaving] = useState(false)
  /** Une restauration de version part : ni enregistrement automatique ni saisie tant qu'elle n'a pas répondu (même `lockVersion`, faux conflit). */
  const [restoring, setRestoring] = useState(false)
  const [reloadError, setReloadError] = useState<string | null>(null)
  /** Les lignes (rangs de l'API) qu'un `422 INGREDIENT_NOT_LINKED` a refusées. */
  const [notLinked, setNotLinked] = useState<number[]>([])
  const [customAllergenError, setCustomAllergenError] = useState<string | null>(null)
  /** La fiche telle que le dernier enregistrement l'a rendue : sert de référence tant que la liste n'est pas relue. */
  const [baseline, setBaseline] = useState<{ lock: number; json: string; had: StoredRecipe; dish: Dish } | null>(null)
  /**
   * Un envoi que l'enregistrement automatique ne refait pas tel quel : refusé
   * (4xx, hors conflit), ou accepté mais gardé autrement par l'API. On attend
   * une modification, sans quoi il repartirait en boucle.
   */
  const heldRef = useRef<string | null>(null)
  /** Le même envoi gardé, en état : l'en-tête ne doit pas promettre un enregistrement automatique qui n'aura pas lieu. */
  const [heldJson, setHeldJson] = useState<string | null>(null)
  const hold = (json: string | null) => {
    heldRef.current = json
    setHeldJson(json)
  }
  /** Le brouillon, au moment de l'envoi qui a échoué : une frappe ensuite remet le compteur d'essais à zéro. */
  const retryDraftRef = useRef<Draft | null>(null)
  /** Les échecs passagers (réseau, 5xx) d'affilée : ils espacent les essais suivants. */
  const [retries, setRetries] = useState(0)
  /** Le dernier envoi automatique refusé champ par champ (400, 422), pour en placer les messages. */
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  /** Le dernier envoi voulu : son refus arrive par `saveError`, et se place de même. */
  const [submitted, setSubmitted] = useState<Omit<Refusal, 'error'> | null>(null)

  const diets = useDiets()
  const allergens = useAllergens(REGULATED_ALLERGENS)
  const categories = useDishCategories()
  const reheatModes = useReheatModes(REHEAT_MODES)
  const computedDiets = useComputedDiets()
  const profiles = useRecipeProfiles()

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  /* Les codes se rangent dans l'ordre du référentiel : c'est celui que l'API
     renvoie, donc un cochage dans le désordre ne fait pas diverger le brouillon. */
  const toggle = (k: 'diets' | 'addedAllergens', code: string) => {
    const order = (k === 'diets' ? diets : allergens).map((o) => o.code)
    const rank = (c: string) => {
      const i = order.indexOf(c)
      return i === -1 ? order.length : i
    }
    setD((p) => {
      const cur = p[k]!
      if (cur.includes(code)) return { ...p, [k]: cur.filter((x) => x !== code) }
      // Tri stable : les codes hors référentiel gardent leur ordre, en fin de liste.
      const next = [...cur, code]
        .map((c, i) => ({ c, i }))
        .sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
        .map((x) => x.c)
      return { ...p, [k]: next }
    })
  }

  const saveable = d.name.trim().length >= 2 && d.prepMinutes > 0

  /* Ce qui diffère de la fiche enregistrée, comparé tel que l'API le recevrait. */
  /* Ce que la fiche enregistrée porte de sa recette (la liste relue peut être en retard sur la dernière réponse). */
  const hadRecipe =
    baseline && dish && baseline.lock > dish.lockVersion ? baseline.had : storedRecipe(dish)
  const payload = toPayload(d, hadRecipe)
  const payloadJson = JSON.stringify(payload)
  const saved = useMemo(() => {
    if (!dish) return null
    // La liste relue peut être en retard sur la réponse du dernier enregistrement.
    if (baseline && baseline.lock > dish.lockVersion) return baseline.json
    return JSON.stringify(toPayload(toDraft(dish), storedRecipe(dish)))
  }, [dish, baseline])
  const dirty = saved === null || payloadJson !== saved

  /* Un conflit : la fiche a changé ailleurs. Plus aucun enregistrement, automatique
     ou non, tant qu'on n'a pas rechargé : renvoyer la nouvelle version à notre
     place écraserait l'autre modification. Une liste relue qui porte une version
     plus récente que la nôtre le dit aussi, avant même d'avoir essayé. */
  const conflict =
    conflictSeen ||
    (isConflict(saveError) && saveError !== conflictDismissed) ||
    isConflict(autosaveError) ||
    Boolean(dish && lockVersion !== undefined && dish.lockVersion > lockVersion)

  /* La fiche la plus récente : entre la réponse d'un enregistrement et la liste relue,
     la liste porte encore l'ancienne (son statut, « Prête », la confirmation des
     allergènes). C'est la réponse qui fait foi tant que la liste ne l'a pas rattrapée. */
  const liveDish = baseline && dish && baseline.lock > dish.lockVersion ? baseline.dish : dish

  /* Le brouillon s'enregistre seul tant que la fiche n'est pas Prête : un
     enregistrement d'une fiche Prête crée une version (R6), et une version ne
     naît pas d'une frappe au clavier. Lue sur la liste seule, une réponse qui
     vient de rendre la fiche Prête laisserait partir un second envoi, et une
     seconde version. */
  const autosave = Boolean(
    liveDish && onAutosave && liveDish.status === 'draft' && !liveDish.readiness?.ready,
  )
  /** Ce qui s'envoie : la fiche, avec la version lue. */
  const withLock = (input: DishInput): DishInput =>
    dish && lockVersion !== undefined ? { ...input, lockVersion } : input

  /**
   * Une réponse d'enregistrement (automatique ou voulu) : la version qu'elle
   * porte, la référence de comparaison, et ce que l'API a normalisé, reporté sur
   * le brouillon tel qu'il est maintenant (`mergeSaved`), jamais à sa place.
   */
  function adoptSaved(sentDraft: Draft, res: Dish, hadSent: StoredRecipe) {
    const hadAfter = storedRecipe(res)
    const savedJson = JSON.stringify(toPayload(toDraft(res), hadAfter))
    setLockVersion(res.lockVersion)
    setBaseline({ lock: res.lockVersion, json: savedJson, had: hadAfter, dish: res })
    setD((cur) => mergeSaved(cur, sentDraft, res, hadSent))
    // Sans frappe depuis l'envoi, le brouillon devient `settled`. S'il diffère encore
    // de la fiche, l'API a gardé autre chose (une recette vidée de toutes ses lignes,
    // par exemple) : on ne le renvoie pas en boucle, on attend une modification.
    const settledJson = JSON.stringify(toPayload(mergeSaved(sentDraft, sentDraft, res, hadSent), hadAfter))
    hold(settledJson === savedJson ? null : settledJson)
    // La fiche est enregistrée : un échec d'avant ne vaut plus.
    setRetries(0)
    setAutosaveFailed(false)
    setAutosaveError(null)
    setRefusal(null)
  }

  /* Les valeurs que l'API refuserait : rien ne part tant qu'il en reste. */
  const problems = useMemo(() => fieldProblems(d), [d])
  const firstProblem = Object.keys(problems)[0] ?? null
  const blocked = firstProblem !== null
  useEffect(() => {
    if (!autosave || !dirty || !saveable || saving || autosaving || restoring || conflict || blocked) return
    const sentDraft = d
    const sentHad = hadRecipe
    const sentJson = JSON.stringify(toPayload(sentDraft, sentHad))
    // Ce même envoi a été refusé (un 422, par exemple), ou l'API l'a gardé autrement :
    // on attend une modification.
    if (heldRef.current === sentJson) return
    // Une frappe depuis le dernier échec : on repart du délai normal, pas de 10 à 30 s.
    if (retries > 0 && retryDraftRef.current !== sentDraft) {
      setRetries(0)
      return
    }
    // Après un échec passager, les essais s'espacent : 2,5 s, 10 s, puis 30 s.
    const delay =
      retries === 0 ? AUTOSAVE_DELAY : RETRY_DELAYS[Math.min(retries, RETRY_DELAYS.length) - 1]
    const t = setTimeout(() => {
      setAutosaving(true)
      onAutosave!(withLock(toPayload(sentDraft, sentHad)))
        .then((res) => {
          adoptSaved(sentDraft, res, sentHad)
          setAutosaved(new Date())
        })
        .catch((e: unknown) => {
          if (isConflict(e)) setConflictSeen(true)
          else if (isTransient(e)) {
            retryDraftRef.current = sentDraft
            setRetries((n) => n + 1)
          }
          else {
            hold(sentJson)
            setRefusal({ error: e, json: sentJson, ...sentKeys(sentDraft) })
          }
          setAutosaveFailed(true)
          setAutosaveError(e)
        })
        .finally(() => setAutosaving(false))
    }, delay)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `withLock` ne change qu'avec `lockVersion`, listé ; `adoptSaved` n'utilise que des setters et une ref.
  }, [d, autosave, dirty, saveable, saving, autosaving, restoring, conflict, blocked, lockVersion, onAutosave, retries, hadRecipe])

  /**
   * Repart d'une fiche rendue par l'API, à la place du brouillon : « Recharger »
   * et « Restaurer » le veulent. `baseline` : la fiche de la liste relue fait foi
   * (null), ou, pour une réponse que la liste n'a pas encore, cette réponse même.
   */
  function replaceWith(fresh: Dish, keep: Dish | null) {
    setD(toDraft(fresh))
    setLockVersion(fresh.lockVersion)
    setBaseline(
      keep
        ? {
            lock: keep.lockVersion,
            json: JSON.stringify(toPayload(toDraft(keep), storedRecipe(keep))),
            had: storedRecipe(keep),
            dish: keep,
          }
        : null,
    )
    hold(null)
    setRetries(0)
    setConflictSeen(false)
    setConflictDismissed(saveError)
    setAutosaveFailed(false)
    setAutosaveError(null)
    setDupDismissed(dupError ?? null)
    setNotLinked([])
    setRefusal(null)
    setSubmitted(null)
  }

  /** « Recharger » : relit le plat et repart de lui. Les saisies locales sont perdues. */
  async function reload() {
    if (!onReload || reloading) return
    if (
      dirty &&
      !window.confirm('Recharger efface vos modifications non enregistrées sur cette page. Continuer ?')
    ) {
      return
    }
    setReloading(true)
    setReloadError(null)
    try {
      const fresh = await onReload()
      if (!fresh) {
        setReloadError('Ce plat n’existe plus : il a peut-être été supprimé ailleurs.')
        return
      }
      replaceWith(fresh, null)
    } catch (e) {
      setReloadError(apiMessage(e, 'Le plat n’a pas pu être rechargé.'))
    } finally {
      setReloading(false)
    }
  }

  /* Le bloc des allergènes et le panneau « Prête ? » lisent la fiche la plus récente. */
  const allergenDish = liveDish

  /* Les lignes et les couples que l'API refuserait. */
  const lignesIncompletes = d.ingredients.filter(
    (i) => ingredientStarted(i) && !ingredientReady(i),
  ).length
  /* Un doublon refusé par l'API (422) : ses indices valent pour les lignes envoyées,
     c'est-à-dire après `cleanIngredients`. On les ramène aux lignes affichées. */
  const dupError = [autosaveError, saveError].find(
    (e) => e !== dupDismissed && duplicateLines(e) !== null,
  )
  const dupRows = useMemo(() => {
    const sent = duplicateLines(dupError)
    if (!sent) return []
    return shownGroups(d.ingredients, sent)
  }, [dupError, d.ingredients])
  /* Les lignes que la confirmation a refusées (non reliées), en rangs affichés. */
  const notLinkedRows = useMemo(
    () => shownRows(d.ingredients, notLinked),
    [notLinked, d.ingredients],
  )
  /* Le rang d'une ligne de l'API → la ligne affichée, pour les liens du panneau. */
  const sentRows = useMemo(() => sentIndexes(d.ingredients), [d.ingredients])
  const stepRows = useMemo(() => sentStepIndexes(d.steps), [d.steps])
  /* « Prête » recalculé sur le brouillon à chaque frappe ; le reste vient de la fiche enregistrée. */
  const readiness = liveDish
    ? liveReadiness({ ...d, imageUrl: liveDish.imageUrl }, liveDish.readiness)
    : undefined
  const liensInvalides = d.ingredients.filter((i) => !linkValid(i.link)).length
  const storageIncomplet = Boolean(
    (d.storageMethod ||
      d.storageDays.trim() ||
      d.storageContainer.trim() ||
      d.storageFreezable ||
      d.storageMonths.trim() ||
      d.storageThawing.trim()) &&
      (!d.storageMethod || !d.storageDays.trim()),
  )
  const freezeYes = d.storageFreezable === 'yes'
  const reheatNoteMissing = d.reheatModes.length > 0 && !d.reheatNote.trim()
  /* Sans mode coché, rien du réchauffage ne part (`cleanReheating`) : ce qui est écrit le dit. */
  const reheatLost = [
    d.reheatNote.trim() ? 'les consignes' : null,
    d.reheatTemperature.trim() ? 'la température' : null,
    d.reheatMinutes.trim() ? 'la durée' : null,
    d.reheatContainer.trim() ? 'le contenant' : null,
  ].filter((x): x is string => x !== null)
  const reheatNoteLost = d.reheatModes.length === 0 && reheatLost.length > 0

  /* Sous chaque champ : ce que l'API refuserait (`problems`), sinon ce qu'elle a refusé,
     tant que l'écran est celui de l'envoi refusé. */
  const manualRefusal: Refusal | null =
    saveError && submitted ? { error: saveError, ...submitted } : null
  const refused = [refusal, manualRefusal]
    .filter((r): r is Refusal => r !== null && r.json === payloadJson)
    .reduce<Record<string, string>>((acc, r) => ({ ...refusedFields(r, d), ...acc }), {})
  const fieldMsgs: Record<string, string> = { ...refused, ...problems }
  const invalid = (id: string, also = false) => invalidProps(fieldMsgs, id, also)

  /**
   * Une modification des lignes d'ingrédients, toujours appliquée à la liste du
   * moment : le dialogue de création répond après coup, et sa ligne a pu bouger
   * (ou la liste être reprise après un enregistrement) entre-temps.
   */
  const editRows = (fn: (rows: IngredientRow[]) => IngredientRow[]) => {
    setD((p) => ({ ...p, ingredients: fn(p.ingredients) }))
    if (dupError) setDupDismissed(dupError)
    if (notLinked.length > 0) setNotLinked([])
  }

  return {
    ...props, d, setD, customDiet, setCustomDiet, customAllergen, setCustomAllergen, equipment,
    setEquipment, personalTag, setPersonalTag, autosaved, autosaveFailed, autosaveError,
    lockVersion, setLockVersion, setConflictSeen, reloading, autosaving, restoring, setRestoring,
    reloadError, setNotLinked, customAllergenError, setCustomAllergenError, setBaseline, heldJson,
    setSubmitted, diets, allergens, categories, reheatModes, computedDiets, profiles, set, toggle,
    saveable, hadRecipe, payloadJson, dirty, conflict, liveDish, autosave, withLock, adoptSaved,
    problems, firstProblem, blocked, replaceWith, reload, allergenDish, lignesIncompletes, dupRows,
    notLinkedRows, sentRows, stepRows, readiness, liensInvalides, storageIncomplet, freezeYes,
    reheatNoteMissing, reheatLost, reheatNoteLost, fieldMsgs, invalid, editRows,
  }
}

export type FicheRecette = ReturnType<typeof useFicheRecette>
