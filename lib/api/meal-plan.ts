'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   « Votre menu de la semaine » : `/me/meal-plan`.

   Un seul brouillon par client, gardé par l'API. Il porte tout ce que l'écran
   montre : les plats, le jour de chacun, les allergies vérifiées, les montants.
   L'écran ne calcule rien et ne filtre aucun plat lui-même.
   ───────────────────────────────────────────────────────────────────────────── */

/** Une fourchette tirée des tickets réels du batch cooker, en centimes. */
export interface GroceriesEstimate {
  lowCents: number
  highCents: number
  sessions: number
}

export interface PlanDish {
  id: string
  name: string
  description: string | null
  imageUrl: string | null
  category: string | null
  country: string | null
  mainIngredients: string[]
  allergens: string[]
  totalMinutes: number | null
  /** `null` : pas assez de tickets pour l'estimer. */
  groceriesEstimate: GroceriesEstimate | null
}

/** Ce qui empêche un plat de rester au menu. */
export type DishProblem = 'unavailable' | 'allergens_unverified' | 'allergen_conflict'

export interface PlanItem {
  id: string
  position: number
  day: string | null
  /** Pourquoi ce plat est là : « Vous aimez : lentilles ». */
  reason: string | null
  problem: DishProblem | null
  /** Hors des goûts ou régimes du foyer : le client l'a mis en le sachant. */
  offTaste: boolean
  dish: PlanDish
}

export interface PlanPrice {
  currency: string
  htCents: number
  vatRateBps: number
  vatCents: number
  ttcCents: number
  afterTaxCreditCents: number
  shoppingFeeCents: number
  extraPersonsCents: number
}

export interface FridgeUse {
  name: string
  qty: number | null
  unit: string | null
  state: 'all' | 'part' | 'none' | 'unknown'
  left: number | null
}

export interface MealPlan {
  id: string
  /** Le lundi de la semaine, `AAAA-MM-JJ`. */
  weekStart: string
  persons: number
  chef: {
    id: string
    displayName: string
    city: string | null
    avatarUrl: string | null
    available: boolean
  }
  offer: {
    id: string
    name: string
    /** `null` : nombre de plats libre. */
    mealsIncluded: number | null
    shoppingIncluded: boolean
    durationMinutes: number
  }
  items: PlanItem[]
  /** Les plats qu'il reste à choisir pour remplir l'offre. */
  missing: number
  allergies: {
    declared: boolean
    labels: string[]
    /** Écrites avec les mots du client : le batch cooker les lit lui-même. */
    toCheckWithChef: string[]
    /** Vrai seulement quand chaque plat a été vérifié. */
    respected: boolean
  }
  uncheckedPreferences: string[]
  price: PlanPrice
  groceriesEstimate: GroceriesEstimate | null
  groceriesBudget: { maxCents: number; fits: boolean | null } | null
  fridge: FridgeUse[] | null
  /** Le menu qu'Artemis a préparé le dimanche ; `leftOut` : ce qui a été écarté, et pourquoi. */
  prepared: { at: string; leftOut: string[] } | null
  /** Tout est là pour réserver. */
  ready: boolean
  updatedAt: string
}

export interface LastSession {
  bookingId: string
  startsAt: string
  persons: number
  offer: { id: string; name: string; mealsIncluded: number | null }
  chef: { id: string; displayName: string; city: string | null; avatarUrl: string | null }
  dishes: { id: string; name: string }[]
  /** Le même menu peut être réservé tel quel. */
  repeatable: boolean
}

export interface CurrentPlan {
  plan: MealPlan | null
  lastSession: LastSession | null
}

export interface GroceryLine {
  name: string
  qty: number
  unit: string
  optional?: boolean
  alreadyHave: boolean
  /** Ce que le client a, quand ce n'est pas assez. */
  haveQty: number | null
  toBuyQty: number
  haveFrom: 'client' | 'history' | 'fridge' | null
  /** « 2 pièces chez vous » : une mesure qu'on ne sait pas comparer. */
  haveNote: string | null
}

export interface PlanGroceries {
  plan: MealPlan
  groups: { aisle: string; label: string; lines: GroceryLine[] }[]
  providedByChef: { name: string; qty: number; unit: string }[]
  /** Combien de produits sont cochés d'après les semaines précédentes. */
  fromHistory: number
}

/** Une clé, sous celle du compte : elle part avec lui à la déconnexion. */
const usePlanKey = () => [...useMeKey(), 'meal-plan'] as const

export function useMealPlan() {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const key = usePlanKey()
  return useQuery({
    queryKey: key,
    queryFn: () => apiFetch<CurrentPlan>('/me/meal-plan'),
    enabled: isLoaded && !!isSignedIn,
    // Relu à chaque arrivée : les allergies ou la carte ont pu changer entre-temps.
    staleTime: 0,
  })
}

/** Range le menu que l'API vient de rendre : l'écran suit sans relire. */
export function useStorePlan() {
  const qc = useQueryClient()
  const key = usePlanKey()
  return (plan: MealPlan | null) => {
    qc.setQueryData<CurrentPlan>(key, (old) => ({ lastSession: old?.lastSession ?? null, plan }))
    qc.invalidateQueries({ queryKey: [...key, 'groceries'] })
    qc.invalidateQueries({ queryKey: [...key, 'alternatives'] })
  }
}

function usePlanMutation<V>(
  run: (apiFetch: ReturnType<typeof useApiFetch>, input: V) => Promise<MealPlan>,
) {
  const apiFetch = useApiFetch()
  const store = useStorePlan()
  const qc = useQueryClient()
  const key = usePlanKey()
  return useMutation({
    mutationFn: (input: V) => run(apiFetch, input),
    onSuccess: store,
    // Le menu a pu bouger ailleurs (un autre onglet) : on relit ce qu'il est vraiment.
    onError: () => qc.invalidateQueries({ queryKey: key }),
  })
}

export interface StartPlan {
  serviceOfferId: string
  persons?: number
  /** Les plats déjà choisis ; l'API complète. */
  mealIds?: string[]
}

/** `PUT /me/meal-plan` : un nouveau menu, à la place de l'ancien. */
export const useStartPlan = () =>
  usePlanMutation<StartPlan>((apiFetch, body) =>
    apiFetch('/me/meal-plan', { method: 'PUT', body }),
  )

export const useUpdatePlan = () =>
  usePlanMutation<{ persons?: number; groceriesBudgetCents?: number | null }>((apiFetch, body) =>
    apiFetch('/me/meal-plan', { method: 'PATCH', body }),
  )

/** Sans `mealId`, l'API prend le plat suivant qui convient au foyer. */
export const useReplaceDish = () =>
  usePlanMutation<{ itemId: string; mealId?: string }>((apiFetch, { itemId, mealId }) =>
    apiFetch(`/me/meal-plan/items/${itemId}/replace`, { method: 'POST', body: { mealId } }),
  )

export const useAddDish = () =>
  usePlanMutation<{ mealId?: string }>((apiFetch, body) =>
    apiFetch('/me/meal-plan/items', { method: 'POST', body }),
  )

export const useRemoveDish = () =>
  usePlanMutation<string>((apiFetch, itemId) =>
    apiFetch(`/me/meal-plan/items/${itemId}`, { method: 'DELETE' }),
  )

/** Une proposition de l'assistant, acceptée : tous les plats changent, ou aucun. */
export const useSwapDishes = () =>
  usePlanMutation<{ itemId: string; mealId: string }[]>((apiFetch, swaps) =>
    apiFetch('/me/meal-plan/swaps', { method: 'PUT', body: { swaps } }),
  )

/** Les autres plats du batch cooker qui conviennent au foyer, le meilleur d'abord. */
export function useAlternatives(itemId: string | null, open: boolean) {
  const apiFetch = useApiFetch()
  const key = usePlanKey()
  return useQuery({
    queryKey: [...key, 'alternatives', itemId ?? 'ajout'],
    queryFn: () =>
      apiFetch<{ data: PlanDish[] }>(
        `/me/meal-plan/alternatives${itemId ? `?itemId=${itemId}` : ''}`,
      ),
    enabled: open,
  })
}

export function usePlanGroceries() {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const key = usePlanKey()
  return useQuery({
    queryKey: [...key, 'groceries'],
    queryFn: () => apiFetch<PlanGroceries>('/me/meal-plan/groceries'),
    enabled: isLoaded && !!isSignedIn,
    staleTime: 0,
  })
}

/** « J'ai déjà » : la ligne bascule tout de suite, l'API confirme ensuite. */
export function useSetPantry() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const key = [...usePlanKey(), 'groceries']
  return useMutation({
    mutationFn: (items: { name: string; unit: string; have: boolean }[]) =>
      apiFetch<PlanGroceries>('/me/meal-plan/pantry', { method: 'PUT', body: { items } }),
    onMutate: async (items) => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<PlanGroceries>(key)
      const said = new Map(items.map((item) => [item.name, item.have]))
      qc.setQueryData<PlanGroceries>(
        key,
        (old) =>
          old && {
            ...old,
            groups: old.groups.map((group) => ({
              ...group,
              lines: group.lines.map((line) => {
                const have = said.get(line.name)
                return have === undefined
                  ? line
                  : {
                      ...line,
                      alreadyHave: have,
                      haveQty: null,
                      haveNote: null,
                      toBuyQty: have ? 0 : line.qty,
                      haveFrom: have ? ('client' as const) : null,
                    }
              }),
            })),
          },
      )
      return { before }
    },
    onError: (_e, _items, context) => {
      if (context?.before) qc.setQueryData(key, context.before)
    },
    onSuccess: (groceries) => {
      // Deux clics rapprochés : seule la dernière réponse compte.
      if (qc.isMutating({ mutationKey: ['pantry'] }) <= 1) qc.setQueryData(key, groceries)
    },
    mutationKey: ['pantry'],
  })
}
