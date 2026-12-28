'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiBlob, useApiFetch } from '../client'
import { useMeKey } from '../keys'
import type { Reheating } from '../chef-catalog'
import type { BookingStatus } from './types'

/* Autour d’une session : liste de courses, fiches recettes, conservation. */

export interface MissionLine {
  name: string
  qty: number
  unit: string
  /** `true` quand le batch cooker a corrigé ou ajouté la ligne. */
  edited?: boolean
  /** Réponse du client : il l'a déjà, le batch cooker ne l'achète pas. */
  alreadyHave?: boolean
  /** Réponse du client : son commentaire sur la ligne. */
  comment?: string | null
  /** Facultative dans toutes les recettes qui la demandent : affichée avec un badge. */
  optional?: true
  /** Quantité déjà au placard (partiel) ; `null` si rien ou tout. */
  haveQty?: number | null
  /** Quantité à acheter après déduction de `haveQty` (arrondi d'affichage). */
  toBuyQty?: number
  /** Réponse du batch cooker au commentaire actuel. */
  chefReply?: { reply: string; repliedAt: string } | null
  /** Vue batch cooker : « j'apporte » (produit de base qu'il a toujours). */
  providedByChef?: boolean
  /** Les plats qui demandent cette ligne, montrés dessous, des deux côtés. */
  fromDishes?: string[]
}

/**
 * L'échange autour de la liste (Recettes §10.7, quand le batch cooker fait les
 * courses). Calculé par l'API, jamais par nous : `preparing` (pas encore
 * envoyée), `sent`, `update_sent` (renvoyée depuis la dernière réponse du
 * client), `final_received`, `final_sent` (le batch cooker a envoyé la version
 * finale : figée des deux côtés), `frozen` (après `deadline`, midi la veille).
 */
export type ShoppingListStatus =
  | 'preparing'
  | 'sent'
  | 'update_sent'
  | 'final_received'
  | 'final_sent'
  | 'frozen'

export interface MissionGroup {
  aisle: string
  lines: MissionLine[]
}

export interface MissionShoppingList {
  missionId: string
  persons: number | null
  generatedAt: string | null
  groups: MissionGroup[]
  /** Le client fait les courses lui-même : pas d'aller-retour de la liste. */
  shoppingByClient?: boolean
  deadline?: string
  status?: ShoppingListStatus
  /** Nombre d'envois par le batch cooker. Renvoyé avec la réponse du client. */
  version?: number
  sentAt?: string | null
  finalReceivedAt?: string | null
  /** La version finale envoyée par le batch cooker : plus rien ne change. */
  finalSentAt?: string | null
  /** Vue batch cooker : chaque plat, les portions cuisinées et celles de sa recette. */
  dishes?: MissionDish[]
  /** Recettes lot 4 : « Courses faites », et le total du ticket s'il a été saisi. */
  groceries?: Groceries
  /** Coches du client : `null` si elles ne répondent pas à la version courante. */
  marksUpdatedAt?: string | null
  /** Vue batch cooker : des corrections n'ont pas encore été envoyées. */
  pendingChanges?: boolean
  /** Vue batch cooker : écart avec la version envoyée (`null` avant le 1er envoi). */
  changesSinceSent?: {
    added: MissionLine[]
    removed: MissionLine[]
    changed: { before: MissionLine; after: MissionLine }[]
  } | null
  /** Vue client : lignes apportées par le batch cooker, sans case à cocher. */
  providedByChef?: MissionLine[]
}

/** Un plat de la prestation : 1 personne = 1 portion, ajustable par le batch cooker. */
export interface MissionDish {
  mealId: string
  name: string
  /** Portions cuisinées pour la prestation (les personnes réservées, sauf ajustement). */
  portions: number
  /** Portions pour lesquelles la recette est écrite. */
  recipePortions: number
}

export interface Groceries {
  validatedAt: string | null
  /** Centimes. À titre d'information : aucun paiement des courses pour l'instant. */
  amountCents: number | null
}

/**
 * `GET /chef-missions/{id}/shopping-list` — calculée depuis les recettes de la
 * prestation, mise à l'échelle des portions, groupée par rayon. Lisible par le
 * batch cooker, les admins **et** le client.
 */
export function useMissionShoppingList(missionId: string | undefined) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'mission', missionId, 'shopping-list'],
    queryFn: () => apiFetch<MissionShoppingList>(`/chef-missions/${missionId}/shopping-list`),
    enabled: !!missionId,
  })
}

function useMissionMutation<TInput>(
  run: (apiFetch: ReturnType<typeof useApiFetch>, input: TInput) => Promise<MissionShoppingList>,
) {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (input: TInput) => run(apiFetch, input),
    onSuccess: (liste) => {
      qc.setQueryData([...meKey, 'mission', liste.missionId, 'shopping-list'], liste)
      qc.invalidateQueries({ queryKey: [...meKey, 'mission', liste.missionId] })
    },
  })
}

/**
 * `PUT /chef-missions/{id}/shopping-list` — la liste entière, telle qu'on la
 * veut. Ce qui diffère des recettes est gardé comme correction et **survit à
 * chaque recalcul** ; une ligne calculée qu'on retire est barrée.
 */
export const useSaveMissionShoppingList = () =>
  useMissionMutation<{ id: string; lines: Required<MissionLine & { aisle: string }>[] }>(
    (f, { id, lines }) =>
      f<MissionShoppingList>(`/chef-missions/${id}/shopping-list`, {
        method: 'PUT',
        body: { lines: lines.map(({ name, qty, unit, aisle, providedByChef }) => ({
            name,
            qty,
            unit,
            aisle,
            providedByChef,
          })) },
      }),
  )

/** `POST /chef-missions/{id}/shopping-list/reset` — abandonne les corrections. */
export const useResetMissionShoppingList = () =>
  useMissionMutation<string>((f, id) =>
    f<MissionShoppingList>(`/chef-missions/${id}/shopping-list/reset`, { method: 'POST' }),
  )

/**
 * `POST /chef-missions/{id}/shopping-list/send` — envoie la liste au client, ou
 * la renvoie après une correction qu'il doit voir. Jusqu'à midi la veille.
 */
export const useSendMissionShoppingList = () =>
  useMissionMutation<string>((f, id) =>
    f<MissionShoppingList>(`/chef-missions/${id}/shopping-list/send`, { method: 'POST' }),
  )

/**
 * `POST /chef-missions/{id}/shopping-list/finalize` — la version finale : envoyée
 * au client puis figée des deux côtés, quel que soit celui qui fait les courses.
 */
export const useFinalizeMissionShoppingList = () =>
  useMissionMutation<string>((f, id) =>
    f<MissionShoppingList>(`/chef-missions/${id}/shopping-list/finalize`, { method: 'POST' }),
  )

/**
 * `PATCH /chef-missions/{id}/dish-portions` — cuisiner un plat pour d'autres
 * portions (un gâteau entier). La liste suit au prorata ; le prix ne bouge pas.
 */
export const useSetDishPortions = () =>
  useMissionMutation<{ id: string; mealId: string; portions: number }>(
    (f, { id, mealId, portions }) =>
      f<MissionShoppingList>(`/chef-missions/${id}/dish-portions`, {
        method: 'PATCH',
        body: { mealId, portions },
      }),
  )

export interface ShoppingMark {
  name: string
  unit: string
  alreadyHave?: boolean
  /** Quantité déjà au placard : 0 < haveQty < qty (≥ qty équivaut à alreadyHave). */
  haveQty?: number
  comment?: string
}

/** `PATCH /me/bookings/{id}/shopping-list/marks` — coches au fil de l'eau (fusion par ligne). */
export const useSaveShoppingMarks = () =>
  useMissionMutation<{ id: string; version: number; marks: ShoppingMark[] }>(
    (f, { id, version, marks }) =>
      f<MissionShoppingList>(`/me/bookings/${id}/shopping-list/marks`, {
        method: 'PATCH',
        body: { version, marks },
      }),
  )

export interface ChefReply {
  name: string
  unit: string
  /** 280 caractères max ; `null` efface la réponse. */
  reply: string | null
}

/** `PATCH /chef-missions/{id}/shopping-list/replies` — réponses aux commentaires du client. */
export const useReplyShoppingComments = () =>
  useMissionMutation<{ id: string; replies: ChefReply[] }>((f, { id, replies }) =>
    f<MissionShoppingList>(`/chef-missions/${id}/shopping-list/replies`, {
      method: 'PATCH',
      body: { replies },
    }),
  )

/** `GET` / `PUT /me/chef/pantry-staples` — produits que le batch cooker apporte toujours. */
export function usePantryStaples() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef', 'pantry-staples'],
    queryFn: () => apiFetch<{ staples: string[] }>('/me/chef/pantry-staples'),
  })
}

export function useSavePantryStaples() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (staples: string[]) =>
      apiFetch<{ staples: string[] }>('/me/chef/pantry-staples', {
        method: 'PUT',
        body: { staples },
      }),
    onSuccess: (data) => qc.setQueryData([...meKey, 'chef', 'pantry-staples'], data),
  })
}

/**
 * `POST /me/bookings/{id}/shopping-list/submit` — la liste finale du client :
 * ce qu'il a déjà et ses commentaires, pour la `version` qu'il a sous les yeux.
 * Renvoyable jusqu'à midi la veille. `SHOPPING_LIST_UPDATED` : le batch cooker
 * l'a renvoyée entre-temps, il faut la relire.
 */
export const useSubmitShoppingList = () =>
  useMissionMutation<{ id: string; version: number; marks: ShoppingMark[] }>(
    (f, { id, version, marks }) =>
      f<MissionShoppingList>(`/me/bookings/${id}/shopping-list/submit`, {
        method: 'POST',
        body: { version, marks },
      }),
  )

export interface RecipeSheetDish {
  id: string
  name: string
  country: string | null
  category: string | null
  diets: string[]
  customDiets: string[]
  allergens: string[]
  allergensNone: boolean
  customAllergens: string[]
}

export interface MissionRecipeSheet {
  missionId: string
  dish: RecipeSheetDish
  portions: number
  recipe: {
    ingredients: { name: string; qty: number; unit: string; aisle: string }[]
    /** §4.5 : `type` est un code de `GET /referentials/step-types`, ou null. */
    steps: { order: number; text: string; type: string | null; durationMinutes: number | null }[]
    /** Les consignes du jour : le réchauffage ne fait pas partie de la version. */
    reheating?: Reheating | null
    storage?: { method?: string; days?: number; container?: string | null } | null
  }
  /**
   * La prestation cuisine la version épinglée à la réservation.
   * `newerAvailable` dit que la recette a changé depuis, sans que la
   * prestation ne bouge.
   */
  version: { pinned: number; current: number; newerAvailable: boolean }
  /**
   * Ce que le batch cooker a écrit de CE plat dans CETTE prestation : comment
   * le réchauffer, comment le garder. À côté des consignes de la recette, sans
   * les remplacer. Absent d'une API d'avant le 10/11.
   */
  notes?: { reheating: string | null; storage: string | null }
}

/** Les statuts où le batch cooker peut écrire ses notes : il cuisine, ou c'est fait. */
export const DISH_NOTES_OPEN: BookingStatus[] = ['cooking', 'delivered', 'completed']

export interface DishNotes {
  reheatingNote: string | null
  storageNote: string | null
}

/**
 * `PUT /chef-missions/{id}/dishes/{dishId}/notes` — les notes du batch cooker
 * sur un plat de la prestation. Un champ absent reste, un champ vide s'efface.
 * `409 PRESTATION_NOT_STARTED` avant qu'il soit en cuisine.
 */
export function useSaveDishNotes() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({
      missionId,
      dishId,
      notes,
    }: {
      missionId: string
      dishId: string
      notes: Partial<DishNotes>
    }) =>
      apiFetch<DishNotes>(`/chef-missions/${missionId}/dishes/${dishId}/notes`, {
        method: 'PUT',
        body: notes,
      }),
    onSuccess: (_saved, { missionId }) =>
      qc.invalidateQueries({ queryKey: [...meKey, 'mission', missionId, 'recipe-sheet'] }),
  })
}

export function useMissionRecipeSheet(
  missionId: string | undefined,
  dishId: string | undefined,
  portions?: number,
) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'mission', missionId, 'recipe-sheet', dishId, portions ?? 'booked'],
    queryFn: () =>
      apiFetch<MissionRecipeSheet>(
        `/chef-missions/${missionId}/dishes/${dishId}/recipe-sheet${
          portions != null ? `?portions=${portions}` : ''
        }`,
      ),
    enabled: !!missionId && !!dishId,
    retry: false,
  })
}

/**
 * `POST /chef-missions/{id}/groceries/validate` — « Courses faites » (lot 4). Le
 * montant du ticket est facultatif ; confirmer de nouveau le remplace.
 */
export function useValidateGroceries() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ missionId, amountCents }: { missionId: string; amountCents: number | null }) =>
      apiFetch<{ missionId: string; groceries: Groceries }>(
        `/chef-missions/${missionId}/groceries/validate`,
        { method: 'POST', body: { amountCents } },
      ),
    onSuccess: (_saved, { missionId }) => {
      qc.invalidateQueries({ queryKey: [...meKey, 'mission', missionId] })
      qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
    },
  })
}

/** La date « à manger avant » d'un plat, telle que l'API la calcule. */
export interface EatBefore {
  /** `YYYY-MM-DD` : celle du batch cooker si posée, sinon celle proposée. */
  date: string | null
  /** Jour de la prestation + jours au frais de la recette figée. */
  proposed: string | null
  setByChef: boolean
  setAt: string | null
  fridgeDays: number | null
  /** Au-delà du seuil réglé dans la console (4 jours par défaut) : une alerte, jamais un blocage. */
  fridgeAlert: boolean
}

export interface ConservationDish {
  mealId: string
  name: string
  storage: {
    method: string | null
    days: number | null
    container: string | null
    freezable: boolean | null
    freezerMonths: number | null
    thawing: string | null
  } | null
  reheating: Reheating | null
  notes: { storage: string | null; reheating: string | null }
  eatBefore: EatBefore
}

export interface DateChange {
  mealId: string
  value: string | null
  changedAt: string
  /** Le batch cooker ne lit que le rôle ; la console, aussi le nom. */
  changedBy: { role: 'chef' | 'admin' | null; id?: string | null; name?: string | null }
}

export interface ConservationSheet {
  bookingId: string
  startsAt: string
  status: BookingStatus
  fridgeAlertDays: number
  /** Du plus court au plus long délai. */
  dishes: ConservationDish[]
  /** Batch cooker et console seulement. */
  history?: DateChange[]
}

/**
 * `GET /chef-missions/{id}/conservation` — le client la lit une fois les plats
 * livrés (`409 CONSERVATION_NOT_READY` avant) ; le batch cooker à tout moment.
 */
export function useConservation(missionId: string | undefined, enabled = true) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'mission', missionId, 'conservation'],
    queryFn: () => apiFetch<ConservationSheet>(`/chef-missions/${missionId}/conservation`),
    enabled: !!missionId && enabled,
    retry: false,
  })
}

/* La date « à manger avant » n'est plus choisie par le batch cooker (06/12) : l'API
   la calcule depuis la recette et refuse `PUT …/eat-before` (`EAT_BEFORE_COMPUTED`). */

/** `GET /chef-missions/{id}/conservation.pdf` — même accès que la fiche. */
export function useConservationPdf() {
  const apiBlob = useApiBlob()
  return useMutation({
    mutationFn: async ({ missionId, day }: { missionId: string; day: string }) => {
      const pdf = await apiBlob(`/chef-missions/${missionId}/conservation.pdf`)
      const url = URL.createObjectURL(pdf)
      const a = document.createElement('a')
      a.href = url
      a.download = `conservation-${day}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    },
  })
}

/**
 * `GET /chef-missions/{id}/shopping-list.pdf` (06/12) : la liste mise en page par
 * l'API, à imprimer et cocher en magasin. Remplace l'ancien export `.txt`.
 */
export function useShoppingListPdf() {
  const apiBlob = useApiBlob()
  return useMutation({
    mutationFn: async ({ missionId, reference }: { missionId: string; reference?: string | null }) => {
      const pdf = await apiBlob(`/chef-missions/${missionId}/shopping-list.pdf`)
      const url = URL.createObjectURL(pdf)
      const a = document.createElement('a')
      a.href = url
      a.download = `liste-de-courses${reference ? `-${reference}` : ''}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    },
  })
}

/** `POST /chef-missions/{id}/recipes/repin` — refusé dès que la prestation a commencé. */
export const useRepinMissionRecipes = () =>
  useMissionMutation<string>((f, id) =>
    f<MissionShoppingList>(`/chef-missions/${id}/recipes/repin`, { method: 'POST' }),
  )
