'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, Check, Loader2, RotateCw, Save } from 'lucide-react'
import { Hint } from '@/components/shared/Hint'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { COUNTRIES_ALPHA } from '@/lib/chef/countries'
import { fieldTarget, focusField, liveReadiness, problemText } from '@/lib/chef/readiness'
import {
  DECLARED_DIETS,
  refLabel,
  useAllergens,
  useComputedDiets,
  useDiets,
  useDishCategories,
  useRecipeProfiles,
  useReheatModes,
} from '@/lib/api/referentials'
import { apiMessage } from '@/lib/api/messages'
import RecipeHistory from './RecipeHistory'
import {
  DISH_LIMITS,
  FREEZER_MONTHS,
  FREE_LIST_LIMITS,
  THAWING_MAX,
  MONTHS,
  REGULATED_ALLERGENS,
  REHEAT_MODES,
  STORAGE_METHODS,
  cleanIngredients,
  ingredientReady,
  ingredientStarted,
  linkValid,
  seasonsLine,
  sentIndexes,
  sentStepIndexes,
  shownGroups,
  shownRows,
  type IngredientRow,
} from '@/lib/recipe-fields'
import {
  DIFFICULTY_LABEL,
  type Dish,
  type DishInput,
  type Problem,
  type Difficulty,
} from '@/lib/api/chef-catalog'
import {
  type Draft,
  duplicateLines,
  EMPTY_DISH_JSON,
  mergeSaved,
  normalise,
  storedRecipe,
  type StoredRecipe,
  toDraft,
  toPayload,
} from './dish-form/brouillon'
import {
  enumeration,
  fieldProblems,
  type GroupKey,
  groupOfField,
  heure,
  type Refusal,
  refusedFields,
  sentKeys,
} from './dish-form/controles'
import {
  AUTOSAVE_DELAY,
  isConflict,
  isForbidden,
  isSessionLost,
  isTransient,
  RETRY_DELAYS,
} from './dish-form/erreurs-api'
import {
  Chips,
  Field,
  FreeList,
  Group,
  type GroupNote,
  invalidProps,
  MissingGroup,
  Note,
  ProblemText,
  RequiredMark,
} from './dish-form/Champs'
import { PhotoField } from './dish-form/PhotoField'
import { AddedAllergens, AllergenCheck, RecipeAllergens } from './dish-form/Allergenes'
import { IngredientRows } from './dish-form/Ingredients'
import { FicheCourses } from './dish-form/FicheCourses'
import { StepRows } from './dish-form/Etapes'
import { VersionCard } from './dish-form/VersionCard'

export default function DishForm({
  dish,
  nom,
  variantOfName,
  onSave,
  onAutosave,
  onReload,
  saving,
  error,
  saveError,
  backHref,
}: {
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
}) {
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
            ? `confirmés le ${new Date(allergenDish.allergensVerifiedAt).toLocaleDateString('fr-FR')}`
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

  /* L'enregistrement automatique a échoué (hors conflit, qui a son bandeau) : la
     saisie reste sur la page, et le chef doit savoir qu'elle n'est pas enregistrée. */
  const unsaved = autosaveFailed && !conflict
  const authLost = isSessionLost(autosaveError)
  const forbidden = isForbidden(autosaveError)
  /* Un envoi qui a réussi mais que l'API a gardé autrement : rien ne repart seul. */
  const heldNow = heldJson !== null && heldJson === payloadJson
  const unsavedTransient = unsaved && isTransient(autosaveError)
  const unsavedText = !unsaved
    ? null
    : unsavedTransient
      ? 'Le brouillon n’a pas pu s’enregistrer (connexion ou serveur) : vos modifications restent sur cette page, et un nouvel essai part tout seul. Pour les enregistrer tout de suite, appuyez sur « Enregistrer ».'
      : authLost
        ? 'Votre session a expiré : reconnectez-vous, puis cliquez sur « Enregistrer ». Le brouillon n’a pas été enregistré ; vos modifications restent sur cette page.'
        : forbidden
          ? `Le brouillon n’a pas été enregistré : ${apiMessage(autosaveError)} Vos modifications restent sur cette page.`
          : `Le brouillon n’a pas été enregistré : ${apiMessage(autosaveError)} Vos modifications restent sur cette page : corrigez ce qui est signalé, puis appuyez sur « Enregistrer ».`
  const unsavedShort = !unsaved
    ? null
    : unsavedTransient
      ? 'Brouillon non enregistré (connexion) : nouvel essai automatique, ou appuyez sur « Enregistrer ».'
      : authLost
        ? 'Votre session a expiré : reconnectez-vous, puis cliquez sur « Enregistrer ».'
        : forbidden
          ? `Brouillon refusé : ${apiMessage(autosaveError)}`
          : 'Brouillon refusé : corrigez ce qui est signalé, puis appuyez sur « Enregistrer ».'
  /* En pratique, un envoi gardé vient d'une ligne commencée mais pas prête, après le
     retrait de toutes les lignes enregistrées : la recette n'est pas vidée tant
     qu'elle est là (R24). On le dit, plutôt qu'un « vérifiez » sans objet. */
  const blockedText = 'Rien ne s’enregistre : corrigez d’abord les champs signalés en rouge.'
  /* Une fiche Prête ou publiée ne s'enregistre qu'au bouton (R6) : le dire dès la
     première frappe, sans quoi l'en-tête afficherait « Version 4 » sur des
     modifications qu'un départ effacerait. */
  const manualText = 'Modifications non enregistrées : cliquez sur « Enregistrer »'
  const needText = 'Le nom (2 caractères au moins) et le temps de préparation sont nécessaires pour enregistrer.'
  const heldText =
    lignesIncompletes > 0
      ? 'Une ligne d’ingrédient est incomplète : la recette ne s’enregistre pas telle qu’elle est à l’écran. Complétez cette ligne ou retirez-la.'
      : 'Une partie de vos modifications n’a pas été prise en compte : vérifiez puis cliquez sur « Enregistrer ».'

  /* L'état de l'enregistrement, dans l'en-tête : ce qui n'est pas enregistré passe avant tout. */
  const headerWarning =
    unsavedText ??
    (blocked && dirty
      ? blockedText
      : heldNow
        ? heldText
        : dirty && !saveable
          ? needText
          : dirty && !autosave
            ? manualText
            : null)
  const headerAlert = headerWarning !== null
  const headerText =
    headerWarning ??
    (autosaved && !dirty
      ? `Brouillon enregistré à ${heure(autosaved)}`
      : autosave
        ? 'Brouillon : il s’enregistre tout seul pendant que vous écrivez.'
        : `Version ${liveDish?.recipeVersion ?? ''}`)
  /* La barre du téléphone : la même alerte, en court, sinon ce qui manque à « Prête ». */
  const barWarning =
    unsavedShort ??
    (blocked
      ? blockedText
      : heldNow
        ? heldText
        : !saveable
          ? 'Le nom et le temps de préparation sont nécessaires.'
          : dish && dirty && !autosave
            ? manualText
            : null)
  const barAlert = barWarning !== null && (unsavedShort !== null || saveable)

  /* Fermer ou recharger la page perdrait ce qui n'est pas enregistré, ou l'envoi en
     cours : le navigateur demande d'abord. Un plat neuf compte dès la première saisie. */
  const changed = dish ? dirty : payloadJson !== EMPTY_DISH_JSON
  const leaveGuard = changed || autosaving
  useEffect(() => {
    if (!leaveGuard) return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Safari et les anciens navigateurs attendent encore `returnValue`.
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [leaveGuard])
  /* « Annuler » et « Mes plats » quittent sans recharger : le navigateur ne demande
     rien, le formulaire demande. Un envoi automatique en cours, lui, aboutit quand même. */
  const confirmLeave = (e: React.MouseEvent) => {
    if (
      changed &&
      !window.confirm('Vos modifications ne sont pas enregistrées : quitter la page les efface. Quitter quand même ?')
    ) {
      e.preventDefault()
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (firstProblem) focusField(firstProblem)
        if (!saveable || saving || autosaving || restoring || conflict || blocked) return
        const sentDraft = d
        const sentHad = hadRecipe
        setSubmitted({ json: JSON.stringify(toPayload(sentDraft, sentHad)), ...sentKeys(sentDraft) })
        const pending = onSave(withLock(toPayload(sentDraft, sentHad)))
        // La nouvelle version et ce que l'API a normalisé, comme après un enregistrement
        // automatique. Un échec est montré par la page (`error`).
        if (dish && pending) pending.then((res) => adoptSaved(sentDraft, res, sentHad), () => {})
      }}
    >
      {/* Pendant une restauration, tout le formulaire est inerte : une frappe partirait avec la version périmée. */}
      <fieldset disabled={restoring} className="m-0 min-w-0 space-y-6 border-0 p-0">
      <Link
        href={backHref}
        onClick={confirmLeave}
        className="inline-flex items-center gap-2 text-xs text-ink-mid hover:text-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Mes plats
      </Link>

      {conflict && (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] leading-relaxed text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              Cette recette a été modifiée ailleurs (un autre onglet, ou Lab’s Food a mis à
              jour un ingrédient). Rechargez pour voir la dernière version.
            </p>
            <p className="mt-1">
              Rien n’a été écrit, et l’enregistrement est suspendu.{' '}
              {dirty
                ? 'Recharger efface les modifications que vous n’avez pas enregistrées sur cette page.'
                : 'Vous n’avez pas de modification en attente sur cette page.'}{' '}
              Relisez surtout les allergènes avant de les confirmer.
            </p>
            {reloadError && <p className="mt-1 font-semibold">{reloadError}</p>}
          </div>
          {onReload && (
            <button
              type="button"
              onClick={reload}
              disabled={reloading}
              className="btn btn-primary text-xs disabled:opacity-55"
            >
              {reloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCw className="h-3.5 w-3.5" aria-hidden />
              )}
              Recharger
            </button>
          )}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white lg:p-7"
      >
        <h2 className="relative font-display text-2xl font-bold leading-tight lg:text-3xl">
          {dish ? dish.name : 'Nouveau plat'}
        </h2>
        {dish?.variantOfId && (
          <p className="relative mt-1 flex items-center gap-1 text-xs text-white/80">
            {variantOfName ? `Variante de « ${variantOfName} »` : 'Variante d’un autre de vos plats'}
            <InfoPopover
              label="Qu’est-ce qu’une variante ?"
              className="text-white/70 hover:text-white"
            >
              Une copie d’un de vos plats, faite pour en écrire une autre version. Elle
              reste en brouillon tant que vous ne la publiez pas ; ses allergènes sont à
              confirmer à nouveau, et sa photo est une copie indépendante.
            </InfoPopover>
          </p>
        )}
        <p className="relative mt-1.5 max-w-prose text-sm leading-relaxed text-white/70">
          Le nom et le temps de préparation suffisent pour enregistrer. Le reste
          se complète quand vous voulez — rien n’est public avant publication.
        </p>
        {dish && (
          <p
            role="status"
            className={`relative mt-3 text-xs ${headerAlert ? 'font-semibold text-amber' : 'text-white/80'}`}
          >
            {headerText}
          </p>
        )}
      </motion.div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Le plat ──────────────────────────────────────────────────────── */}
        <div className="space-y-6 lg:col-span-2">
          <p className="text-xs text-ink-soft">
            <span className="text-red-600" aria-hidden>
              *
            </span>{' '}
            Champ nécessaire pour que la fiche soit Prête.
          </p>
          <Group
            title="Le plat"
            summary={summaries.plat}
            notes={notesOf('plat')}
            defaultOpen={blank}
          >
            <Field label="Nom" required>
              <input
                id="dish-name"
                value={d.name}
                maxLength={DISH_LIMITS.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Poulet rôti aux herbes"
                {...invalid('dish-name')}
                className="input-base"
              />
              <ProblemText id="dish-name" msgs={fieldMsgs} />
            </Field>
            <Field
              label="Description courte"
              hint="Ce que le client lit sur la carte. Demandée pour publier."
            >
              <textarea
                id="dish-description"
                value={d.description ?? ''}
                maxLength={DISH_LIMITS.description}
                onChange={(e) => set('description', e.target.value)}
                rows={3}
                placeholder="Poulet fermier rôti, thym et romarin, pommes de terre grenaille."
                {...invalid('dish-description')}
                className="input-base resize-y"
              />
              <ProblemText id="dish-description" msgs={fieldMsgs} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Pays d’origine"
                hint="Facultatif. Il colore la carte culinaire du client."
                popover={
                  <InfoPopover label="L’origine est-elle obligatoire ?">
                    Non. Sans pays choisi, la fiche indique « Non spécifié ». L’origine
                    n’empêche ni « Prête » ni la publication.
                  </InfoPopover>
                }
              >
                <select
                  id="dish-country"
                  value={d.country ?? ''}
                  onChange={(e) => set('country', e.target.value)}
                  className="input-base"
                >
                  <option value="">Non spécifié</option>
                  {COUNTRIES_ALPHA.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Place dans le repas" required>
                <select
                  id="dish-category"
                  value={d.category ?? ''}
                  onChange={(e) => set('category', e.target.value)}
                  className="input-base"
                >
                  <option value="">À préciser</option>
                  {categories.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Hint id="recette-temps-prives">
              Les temps de préparation et de cuisson ne sont pas montrés aux clients :
              ils restent dans votre espace.
            </Hint>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field
                label="Portions"
                required
                hint="1 portion = 1 personne."
                popover={
                  <InfoPopover label="Comment les portions sont-elles utilisées ?">
                    Les quantités de la recette sont écrites pour ce nombre de portions.
                    Dans chaque prestation, elles sont recalculées au prorata des
                    personnes réservées : pour 5 personnes, une recette de 7 portions est
                    multipliée par 5/7. Les quantités fixes ne bougent pas, et vous pouvez
                    ajuster les portions d’un plat dans la prestation. Le client, lui, ne
                    voit que des personnes.
                  </InfoPopover>
                }
              >
                <input
                  id="dish-portions"
                  type="number"
                  min={DISH_LIMITS.portions.min}
                  max={DISH_LIMITS.portions.max}
                  step={1}
                  value={d.portions ?? 4}
                  onChange={(e) => set('portions', Number(e.target.value))}
                  {...invalid('dish-portions')}
                  className="input-base"
                />
                <ProblemText id="dish-portions" msgs={fieldMsgs} />
              </Field>
              <Field label="Prépa (min)" required>
                <input
                  id="dish-prep"
                  type="number"
                  min={1}
                  max={DISH_LIMITS.minutes}
                  step={1}
                  value={d.prepMinutes}
                  onChange={(e) => set('prepMinutes', Number(e.target.value))}
                  {...invalid('dish-prep')}
                  className="input-base"
                />
                <ProblemText id="dish-prep" msgs={fieldMsgs} />
              </Field>
              <Field label="Cuisson (min)" required hint="0 si le plat ne cuit pas.">
                <input
                  id="dish-cook"
                  type="number"
                  min={0}
                  max={DISH_LIMITS.minutes}
                  step={1}
                  value={d.cookMinutes ?? ''}
                  onChange={(e) =>
                    set('cookMinutes', e.target.value ? Number(e.target.value) : null)
                  }
                  {...invalid('dish-cook')}
                  className="input-base"
                />
                <ProblemText id="dish-cook" msgs={fieldMsgs} />
              </Field>
              <Field label="Difficulté">
                <select
                  id="dish-difficulty"
                  value={d.difficulty ?? ''}
                  onChange={(e) => set('difficulty', (e.target.value || null) as Difficulty)}
                  className="input-base"
                >
                  {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((k) => (
                    <option key={k} value={k}>
                      {DIFFICULTY_LABEL[k]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field
              label="Photo du plat"
              hint="Une vraie photo de votre plat, pas une image générée."
              popover={
                <InfoPopover label="Pourquoi une vraie photo ?">
                  Le client réserve sur ce qu’il voit : la photo doit montrer votre plat.
                  Une image générée peut être retirée par l’équipe. Pour l’instant, une
                  fiche sans photo se publie quand même ; ce ne sera bientôt plus le cas.
                </InfoPopover>
              }
            >
              <div id="dish-photo">
                <PhotoField dish={dish} />
              </div>
            </Field>
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Matériel <span className="font-normal text-ink-soft">(facultatif)</span>
                <InfoPopover label="Le matériel est-il contrôlé ?">
                  Non, jamais. C’est un mémo pour vous : il figure sur la fiche et sur le
                  PDF, et n’empêche ni « Prête » ni la publication.
                </InfoPopover>
              </p>
              <FreeList
                id="dish-equipment"
                limits={FREE_LIST_LIMITS.equipment}
                problem={fieldMsgs['dish-equipment']}
                value={equipment}
                onChange={setEquipment}
                items={d.equipment}
                onAdd={(v) => set('equipment', [...d.equipment, v])}
                onRemove={(v) => set('equipment', d.equipment.filter((x) => x !== v))}
                placeholder="Cocotte en fonte, mixeur plongeant…"
              />
            </div>
          </Group>

          {/* ── Classement (§4.8) ────────────────────────────────────────── */}
          <Group
            title="Classement"
            summary={summaries.classement}
            notes={notesOf('classement')}
            hint="Ce qui aide le client à trouver le plat. Rien ici n’empêche de publier."
          >
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Régimes calculés
                <InfoPopover label="D’où viennent les régimes calculés ?">
                  De la liste commune d’ingrédients : un régime s’affiche quand tous les
                  ingrédients le permettent. Ils ne se modifient pas à la main. Tant
                  qu’une ligne n’est pas reliée à la liste, rien n’est calculé. Le client
                  lit « selon les produits achetés ».
                </InfoPopover>
              </p>
              {!dish ? (
                <p className="text-[13px] text-ink-soft">Calculés après le premier enregistrement.</p>
              ) : dish.computedDiets === null ? (
                <p className="text-[13px] text-ink-mid">
                  Non calculé
                  {dish.classification.unlinkedLines > 0 &&
                    ` : ${dish.classification.unlinkedLines} ligne${
                      dish.classification.unlinkedLines > 1 ? 's' : ''
                    } à relier à la liste commune (choisissez l’ingrédient dans les suggestions).`}
                </p>
              ) : dish.computedDiets.length === 0 ? (
                <p className="text-[13px] text-ink-mid">Aucun régime commun à tous les ingrédients.</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {dish.computedDiets.map((c) => (
                    <li
                      key={c}
                      className="rounded-full bg-mint/50 px-3 py-1.5 text-xs font-semibold text-mint-ink"
                    >
                      {refLabel(computedDiets, c)}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div id="dish-declared-diets">
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Régimes déclarés
                <InfoPopover label="Pourquoi déclarer halal ou casher ?">
                  Aucun ingrédient ne prouve qu’un plat est halal ou casher : c’est vous
                  qui le déclarez, sous votre responsabilité.
                </InfoPopover>
              </p>
              <Chips
                options={DECLARED_DIETS}
                selected={d.declaredDiets}
                onToggle={(c) =>
                  set(
                    'declaredDiets',
                    d.declaredDiets.includes(c)
                      ? d.declaredDiets.filter((x) => x !== c)
                      : [...d.declaredDiets, c],
                  )
                }
              />
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-navy">
                Régimes indiqués par vous
              </p>
              <p className="mb-2 text-xs leading-relaxed text-ink-soft">
                Montrés tant que le calcul ne se fait pas. Une carte n’est « sans gluten »
                que si tous ses plats le sont.
              </p>
              <Chips
                options={diets}
                selected={d.diets ?? []}
                onToggle={(c) => toggle('diets', c)}
              />
              <div className="mt-2">
                <FreeList
                  id="dish-custom-diets"
                  limits={FREE_LIST_LIMITS.customDiets}
                  problem={fieldMsgs['dish-custom-diets']}
                  value={customDiet}
                  onChange={setCustomDiet}
                  items={d.customDiets ?? []}
                  onAdd={(v) => set('customDiets', [...(d.customDiets ?? []), v])}
                  onRemove={(v) =>
                    set('customDiets', (d.customDiets ?? []).filter((x) => x !== v))
                  }
                  placeholder="Autre régime"
                />
              </div>
            </div>

            <div id="dish-seasons">
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Saisons
                <InfoPopover label="Comment les saisons sont-elles calculées ?">
                  Les mois que partagent les ingrédients de saison de la liste commune ;
                  « toute l’année » s’il n’y en a pas. Vous pouvez choisir vos propres
                  mois : ils remplacent le calcul.
                </InfoPopover>
              </p>
              <p className="mb-2 text-xs text-ink-mid">
                {d.seasonsOverride.length
                  ? `Vos mois : ${seasonsLine(d.seasonsOverride)}`
                  : dish?.classification.computedSeasonMonths
                    ? `Calculées : ${seasonsLine(dish.classification.computedSeasonMonths)}`
                    : 'Non calculées pour l’instant.'}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {MONTHS.map((m, i) => {
                  const on = d.seasonsOverride.includes(i + 1)
                  return (
                    <li key={m}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          set(
                            'seasonsOverride',
                            on
                              ? d.seasonsOverride.filter((x) => x !== i + 1)
                              : [...d.seasonsOverride, i + 1].sort((a, b) => a - b),
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                          on ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:text-navy'
                        }`}
                      >
                        {m}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {d.seasonsOverride.length > 0 && (
                <button
                  type="button"
                  onClick={() => set('seasonsOverride', [])}
                  className="mt-2 text-xs text-ink-mid underline underline-offset-2 hover:text-navy"
                >
                  Revenir aux saisons calculées
                </button>
              )}
            </div>

            <div id="dish-profiles">
              <p className="mb-1.5 text-[13px] font-semibold text-navy">Profils</p>
              <Chips
                options={profiles}
                selected={d.profiles}
                onToggle={(c) =>
                  set(
                    'profiles',
                    d.profiles.includes(c)
                      ? d.profiles.filter((x) => x !== c)
                      : [...d.profiles, c],
                  )
                }
              />
              <ProblemText id="dish-profiles" msgs={fieldMsgs} />
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Étiquettes personnelles
                <InfoPopover label="Qui voit les étiquettes personnelles ?">
                  Vous seul. Elles servent à ranger vos plats et ne sont jamais montrées
                  aux clients.
                </InfoPopover>
              </p>
              <FreeList
                id="dish-tags"
                limits={FREE_LIST_LIMITS.personalTags}
                problem={fieldMsgs['dish-tags']}
                value={personalTag}
                onChange={setPersonalTag}
                items={d.personalTags}
                onAdd={(v) => set('personalTags', [...d.personalTags, v])}
                onRemove={(v) => set('personalTags', d.personalTags.filter((x) => x !== v))}
                placeholder="Rapide, été, best-seller…"
              />
            </div>
          </Group>

          {/* ── Allergènes ───────────────────────────────────────────────── */}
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

          {/* ── Recette ──────────────────────────────────────────────────── */}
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

          {/* ── Après la session ─────────────────────────────────────────── */}
          <Group
            title="Réchauffage et conservation"
            summary={summaries.conservation}
            notes={notesOf('conservation', conservationNotes)}
            hint="Ce que le client lit dans son espace, plusieurs jours après votre passage."
          >
            <div id="reheat-modes">
              <p className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Se réchauffe au <RequiredMark />
                <InfoPopover label="Changer le réchauffage crée-t-il une version ?">
                  Non. Les modes et les consignes de réchauffage s’appliquent dès
                  l’enregistrement, même sur un plat publié : ni nouvelle version, ni
                  nouvelle confirmation des allergènes.
                </InfoPopover>
              </p>
              <Chips
                options={reheatModes}
                selected={d.reheatModes}
                onToggle={(c) =>
                  set(
                    'reheatModes',
                    d.reheatModes.includes(c)
                      ? d.reheatModes.filter((x) => x !== c)
                      : [...d.reheatModes, c],
                  )
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Température (°C)">
                <input
                  id="reheat-temperature"
                  type="number"
                  min={0}
                  max={DISH_LIMITS.reheatTemperature}
                  step={1}
                  value={d.reheatTemperature}
                  onChange={(e) => set('reheatTemperature', e.target.value)}
                  placeholder="160"
                  {...invalid('reheat-temperature')}
                  className="input-base"
                />
                <ProblemText id="reheat-temperature" msgs={fieldMsgs} />
              </Field>
              <Field label="Durée (min)">
                <input
                  id="reheat-minutes"
                  type="number"
                  min={0}
                  max={DISH_LIMITS.reheatMinutes}
                  step={1}
                  value={d.reheatMinutes}
                  onChange={(e) => set('reheatMinutes', e.target.value)}
                  placeholder="15"
                  {...invalid('reheat-minutes')}
                  className="input-base"
                />
                <ProblemText id="reheat-minutes" msgs={fieldMsgs} />
              </Field>
              <Field label="Contenant conseillé">
                <input
                  id="reheat-container"
                  value={d.reheatContainer}
                  maxLength={DISH_LIMITS.container}
                  onChange={(e) => set('reheatContainer', e.target.value)}
                  placeholder="Plat en verre"
                  {...invalid('reheat-container')}
                  className="input-base"
                />
                <ProblemText id="reheat-container" msgs={fieldMsgs} />
              </Field>
            </div>
            <Field
              label="Consignes de réchauffage"
              required
              hint="Une phrase, celle que vous diriez de vive voix. Demandée pour que la fiche soit Prête."
            >
              <input
                id="reheat-note"
                {...invalid('reheat-note', reheatNoteMissing)}
                value={d.reheatNote}
                onChange={(e) => set('reheatNote', e.target.value)}
                placeholder="Ajoutez une cuillère de bouillon pour éviter le dessèchement."
                maxLength={DISH_LIMITS.reheatNote}
                className="input-base"
              />
              <ProblemText id="reheat-note" msgs={fieldMsgs} />
            </Field>
            {reheatNoteMissing && (
              <Note>Les consignes de réchauffage sont nécessaires pour que la fiche soit Prête.</Note>
            )}
            {reheatNoteLost && (
              <Note>
                {`${enumeration(reheatLost).replace(/^./, (c) => c.toUpperCase())} ne s’enregistre${
                  reheatLost.length > 1 || reheatLost[0] === 'les consignes' ? 'nt' : ''
                } qu’avec un mode de réchauffage : cochez-en un plus haut.`}
              </Note>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Conserver au" required>
                <select
                  id="storage-method"
                  value={d.storageMethod}
                  onChange={(e) => set('storageMethod', e.target.value)}
                  className="input-base"
                >
                  <option value="">Non précisé</option>
                  {STORAGE_METHODS.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Jours de conservation" required>
                <input
                  id="storage-days"
                  type="number"
                  min={0}
                  max={DISH_LIMITS.storageDays}
                  step={1}
                  value={d.storageDays}
                  onChange={(e) => set('storageDays', e.target.value)}
                  placeholder="3"
                  {...invalid('storage-days', Boolean(d.storageMethod) && !d.storageDays.trim())}
                  className="input-base"
                />
                <ProblemText id="storage-days" msgs={fieldMsgs} />
              </Field>
              <Field label="Contenant">
                <input
                  id="storage-container"
                  value={d.storageContainer}
                  maxLength={DISH_LIMITS.container}
                  onChange={(e) => set('storageContainer', e.target.value)}
                  placeholder="Boîte hermétique"
                  {...invalid('storage-container')}
                  className="input-base"
                />
                <ProblemText id="storage-container" msgs={fieldMsgs} />
              </Field>
            </div>

            <fieldset
              id="storage-freezable"
              role="radiogroup"
              aria-required
              aria-describedby="storage-freezable-hint"
            >
              <legend className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
                Congelable <RequiredMark />
                <InfoPopover label="Pourquoi dire si le plat se congèle ?">
                  Le client lit la réponse dans sa fiche. Si le plat se congèle, dites pour
                  combien de mois (3 par défaut) et, si vous le souhaitez, comment le
                  décongeler. Une fiche écrite avant cette
                  question n’a pas de réponse : elle reste « à préciser » jusqu’à ce que vous
                  choisissiez, et ce n’est pas un « non ».
                </InfoPopover>
              </legend>
              <div className="flex flex-wrap gap-4">
                {(
                  [
                    ['yes', 'Oui'],
                    ['no', 'Non'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="inline-flex items-center gap-2 text-[13px] text-navy">
                    <input
                      type="radio"
                      name="storage-freezable"
                      value={value}
                      checked={d.storageFreezable === value}
                      onChange={() =>
                        setD((p) => ({
                          ...p,
                          storageFreezable: value,
                          // « Oui » propose 3 mois, sans écraser une durée déjà saisie.
                          storageMonths:
                            value === 'yes' && !p.storageMonths.trim() ? '3' : p.storageMonths,
                        }))
                      }
                      className="h-4 w-4 accent-navy"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p id="storage-freezable-hint" className="mt-1 text-xs text-ink-soft">
                {d.storageFreezable === ''
                  ? 'À préciser : demandé pour que la fiche soit Prête.'
                  : 'Vous pouvez changer votre réponse à tout moment.'}
              </p>
            </fieldset>

            {freezeYes && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field
                  label="Se garde au congélateur (mois)"
                  required
                  hint={`Un nombre entier de ${FREEZER_MONTHS.min} à ${FREEZER_MONTHS.max}.`}
                >
                  <input
                    id="storage-months"
                    type="number"
                    min={FREEZER_MONTHS.min}
                    max={FREEZER_MONTHS.max}
                    step={1}
                    value={d.storageMonths}
                    onChange={(e) => set('storageMonths', e.target.value)}
                    placeholder="3"
                    {...invalid('storage-months')}
                    className="input-base"
                  />
                  <ProblemText id="storage-months" msgs={fieldMsgs} />
                </Field>
                <Field
                  label="Comment le décongeler"
                  className="sm:col-span-2"
                  hint={`Facultatif. ${d.storageThawing.length} / ${THAWING_MAX} caractères.`}
                >
                  <input
                    id="storage-thawing"
                    value={d.storageThawing}
                    maxLength={THAWING_MAX}
                    onChange={(e) => set('storageThawing', e.target.value)}
                    placeholder="Une nuit au réfrigérateur, puis au four."
                    {...invalid('storage-thawing')}
                    className="input-base"
                  />
                  <ProblemText id="storage-thawing" msgs={fieldMsgs} />
                </Field>
              </div>
            )}
            {freezeYes && !d.storageMonths.trim() && (
              <Note>
                Un plat congelable demande le nombre de mois de conservation pour que la
                fiche soit Prête.
              </Note>
            )}

            {storageIncomplet && (
              <Note>
                La conservation ne s’enregistre qu’avec un lieu et un nombre de jours.
              </Note>
            )}
          </Group>
        </div>

        {/* ── Prête, version, publication ───────────────────────────────────── */}
        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <section className="card-shell rounded-2xl p-5 lg:p-6">
            <h3 className="flex items-center gap-1 font-display text-base font-bold text-navy">
              Prête ?
              <InfoPopover label="Que veut dire « Prête » ?">
                Une fiche est Prête quand tout ce qui sert à cuisiner et à faire les
                courses est rempli, et ses allergènes confirmés. L’origine et le
                matériel ne sont jamais demandés. Publier demande en plus une
                description courte.
              </InfoPopover>
            </h3>

            {!dish ? (
              <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
                Enregistrez le plat : la liste de ce qui manque s’affiche ensuite.
              </p>
            ) : (
              <>
                {readiness?.ready && (
                  <p className="mt-2 flex items-start gap-2 text-[13px] leading-relaxed text-mint-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    {readiness.toPublish.length === 0
                      ? 'La fiche est Prête et publiable. Vous publierez depuis la liste de vos plats, quand il vous conviendra.'
                      : 'La fiche est Prête. Pour la publier, il reste les points ci-dessous.'}
                  </p>
                )}
                <MissingGroup
                  title="Pour être Prête, il manque"
                  items={readiness?.problems ?? []}
                  rows={sentRows}
                  stepRows={stepRows}
                />
                <MissingGroup
                  title="Pour publier, il manque"
                  items={readiness?.toPublish ?? []}
                  rows={sentRows}
                  stepRows={stepRows}
                />
                <MissingGroup
                  title="À surveiller"
                  note="Ces points n’empêchent rien."
                  items={readiness?.warnings ?? []}
                  rows={sentRows}
                  stepRows={stepRows}
                  alert
                />
              </>
            )}
            {dish && dirty && (
              <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                Calculé sur la fiche enregistrée : vos dernières modifications compteront
                une fois enregistrées.
              </p>
            )}
          </section>

          {dish && <VersionCard dish={dish} />}
          {dish && (
            <RecipeHistory
              dish={dish}
              lockVersion={lockVersion}
              dirty={dirty}
              disabled={conflict || saving || autosaving || reloading || restoring}
              onRestored={(restored) => replaceWith(restored, restored)}
              onPending={setRestoring}
              onConflict={() => setConflictSeen(true)}
            />
          )}

          {error && !isConflict(saveError) && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          {/* Ce que l'API refuserait : chaque point mène à son champ. */}
          {blocked && (
            <div className="rounded-2xl bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-700">
              <p className="font-semibold">À corriger avant d’enregistrer</p>
              <ul className="mt-1.5 space-y-1">
                {Object.entries(problems).map(([id, text]) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => focusField(id)}
                      className="text-left underline decoration-red-300 underline-offset-2 hover:decoration-red-700"
                    >
                      {text}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Les actions, à côté du formulaire sur grand écran. */}
          <div className="hidden flex-col gap-2 lg:flex">
            <button
              type="submit"
              disabled={!saveable || saving || autosaving || conflict || Boolean(blocked)}
              className="btn btn-primary w-full text-xs disabled:cursor-not-allowed disabled:opacity-55"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Enregistrement…
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" aria-hidden />
                  {dish ? 'Enregistrer les modifications' : 'Créer le plat'}
                </>
              )}
            </button>
            <Link href={backHref} onClick={confirmLeave} className="btn btn-outline w-full text-xs">
              Annuler
            </Link>
            {!saveable && (
              <p className="text-xs leading-relaxed text-ink-soft">
                Le nom et le temps de préparation sont nécessaires pour
                enregistrer.
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Sur un téléphone, la barre suit : un bouton en pied de page longue se
          cherche, et ce formulaire se remplit souvent debout dans une cuisine. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(31,42,55,0.08)] bg-paper/95 backdrop-blur lg:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p
            role="status"
            className={`min-w-0 flex-1 text-[13px] ${barAlert ? 'font-semibold text-red-700' : 'text-ink-mid'}`}
          >
            {barWarning ??
              ((readiness?.problems.length ?? 0) > 0
                  ? `Il manque ${readiness!.problems.length} point${readiness!.problems.length > 1 ? 's' : ''} pour que la fiche soit Prête.`
                  : (readiness?.toPublish.length ?? 0) > 0
                    ? `La fiche est Prête ; il manque ${readiness!.toPublish.length} point${readiness!.toPublish.length > 1 ? 's' : ''} pour publier.`
                    : dish
                      ? 'La fiche est Prête : rien n’est public tant que vous ne publiez pas.'
                      : 'Enregistré en brouillon : rien n’est public tant que vous ne publiez pas.')}
          </p>
          <div className="flex gap-2">
            <Link href={backHref} onClick={confirmLeave} className="btn btn-outline text-xs">
              Annuler
            </Link>
            <button
              type="submit"
              disabled={!saveable || saving || autosaving || conflict || Boolean(blocked)}
              className="btn btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-55"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> …
                </>
              ) : (
                'Enregistrer'
              )}
            </button>
          </div>
        </div>
      </div>
      <div aria-hidden className="h-16 lg:hidden" />
      </fieldset>
    </form>
  )
}
