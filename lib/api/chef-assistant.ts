'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   L'assistant du batch cooker. Artemis prépare, le batch cooker relit et décide :
   aucune de ces routes n'envoie un message, une offre ou un prix à sa place.
   ───────────────────────────────────────────────────────────────────────────── */

export type TaskKind =
  | 'accept_request'
  | 'answer_reschedule'
  | 'send_list'
  | 'answer_messages'
  | 'price_quote'
  | 'submit_receipts'
  | 'close_session'
  | 'renew_document'

export interface ChefTask {
  kind: TaskKind
  /** « Claire M. » ; `null` quand la tâche ne concerne pas un seul client. */
  client: string | null
  count: number
  /** Prestation, demande, conversation ou type de pièce à ouvrir. */
  targetId: string | null
  startsAt: string | null
  dueAt: string | null
  /** Le nom de la pièce à renouveler. */
  label: string | null
  urgent: boolean
}

export interface ChefToday {
  tasks: ChefTask[]
  /** La session de demain, ou celle d'aujourd'hui. */
  session: {
    bookingId: string
    client: string | null
    startsAt: string
    started: boolean
    dishes: number
    plan: {
      minutes: number
      endsAt: string
      overrun: boolean
      usesOven: boolean
      burners: number
    } | null
  } | null
}

export interface SessionPlan {
  rows: {
    at: string
    kind: 'preheat' | 'prep' | 'oven' | 'hob' | 'boxes'
    dishId: string | null
    dish: string | null
    minutes: number | null
    burner: number | null
    temperature: number | null
    detail: string | null
  }[]
  minutes: number
  endsAt: string
  overrun: boolean
  usesOven: boolean
  burners: number
  /** `missing` : le client a dit ne pas l'avoir ; `unknown` : il n'a rien dit. */
  bring: { label: string; why: 'missing' | 'unknown' | 'always' }[]
  impossible: { code: 'oven' | 'hob'; dishes: string[] }[]
}

export interface ClientTastes {
  /** Faux tant que le client n'a pas accepté. */
  shared: boolean
  notes: { id: string; label: string; from: string }[]
}

export interface DraftReply {
  status: 'ready' | 'nothing' | 'unavailable'
  text: string | null
  reminders: string[]
}

export interface OfferDraft {
  dishes: { id: string; name: string; answers: string | null }[]
  express: string[]
  /** Demandés, mais écartés à cause d'une allergie du client. */
  withheld: string[]
  read: boolean
  allergiesUnknown: boolean
  /** Une demande proche déjà chiffrée par ce batch cooker : un repère, jamais un prix conseillé. */
  reference: {
    clientPriceCents: number
    vatRateBps: number
    on: string
    persons: number | null
    mealsCount: number | null
    accepted: boolean
  } | null
}

export interface FeedbackPoint {
  label: string
  clients: number
}

export interface ChefFeedback {
  status: 'ready' | 'not_enough' | 'unavailable'
  feedback: {
    /** Premier jour du mois résumé, `AAAA-MM-JJ`. */
    month: string
    reviews: number
    messages: boolean
    points: Record<'loved' | 'improve' | 'asked', FeedbackPoint[]>
  } | null
}

export interface RecipeIdea {
  idea: {
    name: string
    pitch: string
    /** « du poisson » ; `null` quand l'idée vient de la saison. */
    asked: string | null
    clients: number
    /** « hiver » */
    season: string
    allergens: { code: string; label: string }[]
  } | null
}

function useChefRead<T>(key: readonly unknown[], path: string, enabled = true, staleTime?: number) {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'chef-assistant', ...key],
    queryFn: () => apiFetch<T>(path),
    enabled: isLoaded && !!isSignedIn && enabled,
    staleTime,
  })
}

/** Relu à chaque retour sur l'accueil : une tâche faite ailleurs doit disparaître. */
export const useChefToday = () => useChefRead<ChefToday>(['today'], '/me/chef/today', true, 0)

export const useSessionPlan = (bookingId: string, enabled = true) =>
  useChefRead<SessionPlan>(
    ['session-plan', bookingId],
    `/chef-missions/${bookingId}/session-plan`,
    enabled,
  )

export const useClientTastes = (bookingId: string) =>
  useChefRead<ClientTastes>(
    ['client-tastes', bookingId],
    `/chef-missions/${bookingId}/client-tastes`,
  )

/** Le résumé et l'idée ne changent pas dans la journée : on ne les redemande pas à chaque visite. */
const UNE_HEURE = 3_600_000

export const useChefFeedback = () =>
  useChefRead<ChefFeedback>(['feedback'], '/me/chef/feedback', true, UNE_HEURE)

export const useRecipeIdea = () =>
  useChefRead<RecipeIdea>(['recipe-idea'], '/me/chef/recipe-idea', true, UNE_HEURE)

export function useDismissRecipeIdea() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const key = [...useMeKey(), 'chef-assistant', 'recipe-idea']
  return useMutation({
    mutationFn: () => apiFetch<void>('/me/chef/recipe-idea/dismiss', { method: 'POST' }),
    onSuccess: () => qc.setQueryData(key, { idea: null } satisfies RecipeIdea),
  })
}

/**
 * Une réponse préparée au dernier message du client. Gardée pour ce message : rouvrir
 * le fil ne la redemande pas, un nouveau message en demande une autre.
 */
export function useDraftReply(conversationId: string, lastMessageId: string | null, enabled: boolean) {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'chef-assistant', 'draft-reply', conversationId, lastMessageId],
    queryFn: () =>
      apiFetch<DraftReply>(`/me/conversations/${conversationId}/draft-reply`, { method: 'POST' }),
    enabled: isLoaded && !!isSignedIn && enabled && !!lastMessageId,
    staleTime: Infinity,
    retry: false,
  })
}

/** Les plats qui répondent à la demande, à cocher : rien n'est envoyé. */
export function useOfferDraft(quoteId: string, enabled = true) {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'chef-assistant', 'offer-draft', quoteId],
    queryFn: () => apiFetch<OfferDraft>(`/me/chef/quotes/${quoteId}/offer-draft`, { method: 'POST' }),
    enabled: isLoaded && !!isSignedIn && enabled,
    staleTime: UNE_HEURE,
    retry: false,
  })
}
