'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'
import { useStorePlan, type MealPlan, type PlanDish } from './meal-plan'

/* ─────────────────────────────────────────────────────────────────────────────
   L'assistant du menu : `/me/meal-plan/assistant`.

   Artemis lit le message ; ce sont des règles qui choisissent les plats, et l'API
   qui écrit la réponse. Rien n'est gardé côté serveur, ni la question ni la
   réponse : la conversation vit dans l'onglet, sous la clé du compte.
   ───────────────────────────────────────────────────────────────────────────── */

export interface FridgeItem {
  name: string
  qty: number | null
  unit: string | null
}

export interface AssistantProposal {
  swaps: { itemId: string; mealId: string }[]
  accept: string
  decline: string
  declined: string[]
}

export interface AssistantMenuDraft {
  kind: 'wishes' | 'fridge' | 'memory'
  dishes: { mealId: string; name: string; why: string }[]
  allUsed: boolean
}

export interface AllergyCard {
  codes: string[]
  custom: string[]
  labels: string[]
  dishes: string[]
  consent: { version: string; text: string }
  /** Le message demandait autre chose : on le renvoie une fois l'allergie tranchée. */
  more: boolean
}

export interface AssistantReply {
  /** `**` entoure les mots en gras. */
  paragraphs: string[]
  changes: { day: string | null; before: string | null; dish: PlanDish }[]
  allergy: AllergyCard | null
  proposal: AssistantProposal | null
  menu: AssistantMenuDraft | null
  /** Lu sur une photo, à relire avant de s'en servir. */
  fridge: FridgeItem[] | null
  maybeAllergy: { codes: string[]; labels: string[] } | null
  planChanged: boolean
}

export interface AssistantAnswer {
  reply: AssistantReply
  plan: MealPlan | null
}

/** La limite de l'API, dite avant l'envoi. */
export const MAX_MESSAGE = 1500
/** L'API refuse un corps de plus d'1 Mo : la photo est réduite avant. */
export const MAX_PHOTO_BASE64 = 900_000

/** Lire un message passe par un modèle : plus long qu'un appel ordinaire. */
const TIMEOUT_MS = 45_000

function useAssistant<V>(path: string, body: (input: V) => unknown) {
  const apiFetch = useApiFetch()
  const store = useStorePlan()
  return useMutation({
    mutationFn: (input: V) =>
      apiFetch<AssistantAnswer>(`/me/meal-plan/assistant${path}`, {
        method: 'POST',
        body: body(input),
        timeoutMs: TIMEOUT_MS,
      }),
    onSuccess: ({ plan }) => store(plan),
  })
}

export const useAskAssistant = () => useAssistant('', (message: string) => ({ message }))

export const useReadFridgePhoto = () =>
  useAssistant('/photo', (photo: { mimeType: string; base64: string }) => photo)

export const useCookFridge = () =>
  useAssistant('/fridge', (items: FridgeItem[]) => ({ items }))

export function useConfirmAllergy() {
  const qc = useQueryClient()
  const meKey = useMeKey()
  const confirm = useAssistant('/allergies', (card: AllergyCard) => ({
    codes: card.codes,
    custom: card.custom,
    consentVersion: card.consent.version,
  }))
  return {
    ...confirm,
    mutate: (card: AllergyCard, options?: Parameters<typeof confirm.mutate>[1]) =>
      confirm.mutate(card, {
        ...options,
        onSuccess: (...args) => {
          // L'allergie est dans le profil : les écrans qui le lisent se mettent à jour.
          qc.invalidateQueries({ queryKey: [...meKey, 'profile'] })
          options?.onSuccess?.(...args)
        },
      }),
  }
}

/* ── La conversation ──────────────────────────────────────────────────────── */

export type Bulle =
  | { id: string; de: 'client'; texte: string }
  | {
      id: string
      de: 'artemis'
      reply: AssistantReply
      /** Le message du client auquel elle répond, pour le reprendre. */
      origine: string
      /** On a répondu : les boutons ont disparu, une question ne se pose qu'une fois. */
      close?: boolean
      /** Une réponse de l'écran lui-même : ses liens vers la suite. */
      liens?: boolean
    }

export const reponse = (...paragraphs: string[]): AssistantReply => ({
  paragraphs,
  changes: [],
  allergy: null,
  proposal: null,
  menu: null,
  fridge: null,
  maybeAllergy: null,
  planChanged: false,
})

/** Le fil, gardé en mémoire le temps de la visite : aller voir les courses ne l'efface pas. */
export function useFil() {
  const qc = useQueryClient()
  const key = [...useMeKey(), 'assistant-menu']
  const { data } = useQuery<Bulle[]>({
    queryKey: key,
    queryFn: () => [],
    enabled: false,
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
  })
  return {
    fil: data,
    changer: (suite: (fil: Bulle[]) => Bulle[]) =>
      qc.setQueryData<Bulle[]>(key, (fil) => suite(fil ?? [])),
  }
}
