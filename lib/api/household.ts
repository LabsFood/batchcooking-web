'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ConservationDish } from './bookings'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   Entre deux sessions : « Mon frigo », les notes pour la prochaine session et
   « Mes statistiques ». L'API décide de tout (ce qui sort du frigo, ce qui est
   compté) : l'écran montre.
   ───────────────────────────────────────────────────────────────────────────── */

export interface FridgeDish extends ConservationDish {
  imageUrl: string | null
  /** `late` : date passée ; `soon` : aujourd'hui ou demain ; `null` : sans date. */
  urgency: 'late' | 'soon' | 'ok' | null
}

export interface FridgeSession {
  bookingId: string
  startsAt: string
  /** Le jour de la session, `AAAA-MM-JJ`. */
  day: string
  chef: string
  dishes: FridgeDish[]
}

export interface GoneDish {
  bookingId: string
  mealId: string
  name: string
  /** `removed` : sa date était passée et personne ne l'a marqué. Jamais « mangé ». */
  reason: 'eaten' | 'removed'
  on: string
  sessionDay: string
}

export interface Fridge {
  left: number
  eaten: number
  sessions: FridgeSession[]
  /** Sur les 60 derniers jours. */
  gone: GoneDish[]
}

const useSignedKey = (...suite: string[]) => {
  const { isLoaded, isSignedIn } = useAuth()
  return { key: [...useMeKey(), ...suite] as const, enabled: isLoaded && !!isSignedIn }
}

export function useFridge() {
  const apiFetch = useApiFetch()
  const { key, enabled } = useSignedKey('fridge')
  return useQuery({ queryKey: key, queryFn: () => apiFetch<Fridge>('/me/fridge'), enabled })
}

/** « Marquer comme mangé », et son annulation. */
export function useMarkEaten() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const { key } = useSignedKey('fridge')
  const stats = useSignedKey('household-stats').key
  return useMutation({
    mutationFn: ({ bookingId, mealId, eaten }: { bookingId: string; mealId: string; eaten: boolean }) =>
      apiFetch<Fridge>(`/me/fridge/${bookingId}/${mealId}`, { method: 'PUT', body: { eaten } }),
    onSuccess: (fridge) => {
      qc.setQueryData(key, fridge)
      qc.invalidateQueries({ queryKey: stats })
    },
  })
}

/* ── Les notes pour la prochaine session ──────────────────────────────────── */

export interface Memo {
  id: string
  text: string
  createdAt: string
  /** Prise en compte : cochée à la main, ou partie avec une réservation. */
  taken: boolean
  booking: { id: string; startsAt: string } | null
}

interface Memos {
  memos: Memo[]
  /** À l'ajout : la note nomme une allergie absente du profil. */
  allergyToDeclare?: boolean
}

export function useMemos() {
  const apiFetch = useApiFetch()
  const { key, enabled } = useSignedKey('memos')
  return useQuery({ queryKey: key, queryFn: () => apiFetch<Memos>('/me/memos'), enabled })
}

type MemoAction = { add: string } | { tick: string; taken: boolean } | { remove: string }

export function useMemoAction() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const { key } = useSignedKey('memos')
  const memory = useSignedKey('taste-memory').key
  return useMutation({
    mutationFn: (action: MemoAction) => {
      if ('add' in action) {
        return apiFetch<Memos>('/me/memos', { method: 'POST', body: { text: action.add } })
      }
      if ('tick' in action) {
        return apiFetch<Memos>(`/me/memos/${action.tick}`, {
          method: 'PATCH',
          body: { taken: action.taken },
        })
      }
      return apiFetch<Memos>(`/me/memos/${action.remove}`, { method: 'DELETE' })
    },
    onSuccess: ({ memos }) => {
      qc.setQueryData<Memos>(key, { memos })
      // Une note apprend un goût, sa suppression l'oublie.
      qc.invalidateQueries({ queryKey: memory })
    },
  })
}

/* ── Mes statistiques ─────────────────────────────────────────────────────── */

export interface HouseholdFigures {
  sessions: number
  hoursSaved: number
  taxCreditCents: number
  /** Après crédit d'impôt, courses à part ; `null` sans session. */
  mealPrice: { ttcCents: number; htCents: number; vatCents: number; vatRateBps: number } | null
  /** `null` tant qu'aucun plat n'a été marqué dans « Mon frigo ». */
  eatenInTime: { count: number; total: number } | null
  savedProducts: { grams: number; pieces: number }
  homemadeMeals: number
  differentRecipes: number
}

export interface HouseholdStats {
  since: string | null
  month: HouseholdFigures
  all: HouseholdFigures
}

export function useHouseholdStats() {
  const apiFetch = useApiFetch()
  const { key, enabled } = useSignedKey('household-stats')
  return useQuery({
    queryKey: key,
    queryFn: () => apiFetch<HouseholdStats>('/me/household-stats'),
    enabled,
  })
}
