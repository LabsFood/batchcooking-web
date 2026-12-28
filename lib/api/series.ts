'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'
import type { Booking, NewBooking, RequestPaymentMethod } from './bookings'
import type { PlanDish } from './meal-plan'

/* ─────────────────────────────────────────────────────────────────────────────
   Les sessions régulières (MajorD, 27/12) : le même créneau, toutes les 1, 2 ou
   4 semaines.

   Une date gardée n'est pas une réservation : elle tient le créneau, rien de
   plus. Le client confirme chaque session (avec ses accords), le batch cooker
   accepte chacune : elle devient alors une réservation comme les autres. Les
   états, les délais et les dates viennent de l'API, l'écran ne calcule rien.
   ───────────────────────────────────────────────────────────────────────────── */

export type Rythme = 1 | 2 | 4
export const RYTHMES: readonly Rythme[] = [1, 2, 4]

export type EtatDate =
  | 'held'
  | 'to_confirm'
  | 'unavailable'
  | 'skipped'
  | 'awaiting_card'
  | 'awaiting_chef'
  | 'confirmed'

export interface DateSerie {
  id: string
  /** Le jour prévu par le rythme, même si le client a pris une autre date. */
  plannedOn: string
  startsAt: string
  endsAt: string
  state: EtatDate
  confirmFrom: string | null
  confirmBy: string | null
  /** Le batch cooker propose cette date à la place d'une autre. */
  proposedByChef: boolean
  booking: { id: string; reference: string | null } | null
}

export interface Serie {
  id: string
  everyWeeks: number
  /** `0` : lundi. */
  weekday: number
  /** Minutes depuis minuit, heure de Paris. */
  startMinute: number
  durationMinutes: number
  pausedUntil: string | null
  endedAt: string | null
  client: { id: string; name: string | null }
  chef: { id: string; displayName: string }
  serviceOffer: { id: string; name: string; mealsIncluded: number | null }
  persons: number | null
  mealsCount: number | null
  dates: DateSerie[]
}

interface Delais {
  /** L'interrupteur de la console : éteint, aucune nouvelle série. */
  enabled: boolean
  horizonWeeks: number
  confirmDays: number
  releaseDays: number
}

export interface MesSeries extends Delais {
  data: Serie[]
}

export interface DatePrevue {
  plannedOn: string
  startsAt: string
  endsAt: string
  available: boolean
}

export interface PlatPrecedent {
  mealId: string
  portions: number
  name: string
  description: string | null
  imageUrl: string | null
  /** `false` : le batch cooker ne le propose plus, il faut le remplacer. */
  available: boolean
}

export interface SessionAConfirmer {
  series: Serie
  date: {
    id: string
    startsAt: string
    endsAt: string
    state: EtatDate
    confirmBy: string
    proposedByChef: boolean
  }
  /** La session d'avant, que celle-ci reprend. */
  previous: {
    bookingId: string
    persons: number | null
    extraMeals: number | null
    shoppingByClient: boolean
    paymentMethod: RequestPaymentMethod | null
    addressLine: string | null
    addressCity: string | null
    addressPostalCode: string | null
    card: { brand: string | null; last4: string } | null
    meals: PlatPrecedent[]
  } | null
}

export type PlatPropose = Pick<PlanDish, 'id' | 'name' | 'imageUrl' | 'mainIngredients'> & {
  reason: string | null
  /** Absent de la session d'avant. */
  changed: boolean
}

/** Ce que la confirmation change par rapport à la session d'avant, et ses accords. */
export type Confirmation = Partial<Omit<NewBooking, 'serviceOfferId' | 'startsAt' | 'repeat'>> & {
  /** Payer avec une autre carte : elle s'enregistre ensuite, comme à la première réservation. */
  newCard?: boolean
}

/** `GET /me/booking-series` : mes sessions régulières en cours, et les délais. */
export function useMesSeries() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'series'],
    queryFn: () => apiFetch<MesSeries>('/me/booking-series'),
    // Une API plus ancienne n'a pas la route : l'écran reste celui d'avant.
    retry: false,
  })
}

/** Les dates qui seraient gardées après une première session. */
export function useDatesPrevues(
  demande: { serviceOfferId: string; startsAt: string; everyWeeks: Rythme } | null,
) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'series', 'dates-prevues', demande],
    queryFn: () => {
      const p = new URLSearchParams({
        serviceOfferId: demande!.serviceOfferId,
        startsAt: demande!.startsAt,
        everyWeeks: String(demande!.everyWeeks),
      })
      return apiFetch<Delais & { dates: DatePrevue[] }>(`/me/booking-series/preview?${p}`)
    },
    enabled: !!demande,
    staleTime: 60_000,
    retry: false,
  })
}

/** Une date à confirmer, avec la session qu'elle reprend. */
export function useSessionAConfirmer(id: string) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'series', 'date', id],
    queryFn: () => apiFetch<SessionAConfirmer>(`/me/booking-series/dates/${id}`),
    retry: false,
  })
}

/** « Demander un menu à Artemis » : une proposition, rien n'est enregistré. */
export function useProposerMenu(id: string) {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: (excludeMealIds: string[]) =>
      apiFetch<{ meals: PlatPropose[] }>(`/me/booking-series/dates/${id}/menu`, {
        method: 'POST',
        body: { excludeMealIds },
      }),
  })
}

/** Confirmer une session : la demande part au batch cooker, avec la carte de la dernière fois. */
export function useConfirmerSession(id: string) {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (body: Confirmation) =>
      apiFetch<Booking>(`/me/booking-series/dates/${id}/confirm`, { method: 'POST', body }),
    onSuccess: () => {
      for (const cle of ['series', 'codes', 'checkout-price']) {
        void qc.invalidateQueries({ queryKey: [...meKey, cle], refetchType: 'none' })
      }
      return qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
    },
  })
}

/** Changer une date, ou la passer : le rythme ne bouge pas. */
export function useChangerDate() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, startsAt }: { id: string; startsAt: string | null }) =>
      startsAt
        ? apiFetch<MesSeries>(`/me/booking-series/dates/${id}`, {
            method: 'PATCH',
            body: { startsAt },
          })
        : apiFetch<MesSeries>(`/me/booking-series/dates/${id}/skip`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...meKey, 'series'] }),
  })
}

/** Mettre en pause (jusqu'à un jour), reprendre ou arrêter. */
export function useReglerSerie() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, geste, until }: { id: string; geste: 'pause' | 'resume' | 'stop'; until?: string }) =>
      apiFetch<Serie>(`/me/booking-series/${id}/${geste}`, {
        method: 'POST',
        ...(until ? { body: { until } } : {}),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...meKey, 'series'] }),
  })
}

/* ── Côté batch cooker ─────────────────────────────────────────────────────── */

export function useSerieDuClient(id: string | undefined) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef-series', id],
    queryFn: () => apiFetch<Serie>(`/chef/booking-series/${id}`),
    enabled: !!id,
    retry: false,
  })
}

/** « Ne plus garder ce créneau » : les sessions déjà acceptées restent prévues. */
export function useNePlusGarder() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (id: string) => apiFetch<Serie>(`/chef/booking-series/${id}/stop`, { method: 'POST' }),
    onSuccess: () => {
      for (const cle of ['chef-series', 'chef-bookings', 'chef-booking', 'agenda']) {
        void qc.invalidateQueries({ queryKey: [...meKey, cle] })
      }
    },
  })
}

/** Proposer une autre date à la place de celle demandée : la demande se ferme, rien n'est prélevé. */
export function useAutreDate() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, startsAt }: { id: string; startsAt: string }) =>
      apiFetch<Booking>(`/chef/bookings/${id}/other-date`, { method: 'POST', body: { startsAt } }),
    onSuccess: () => {
      for (const cle of ['chef-series', 'chef-bookings', 'chef-booking', 'agenda']) {
        void qc.invalidateQueries({ queryKey: [...meKey, cle] })
      }
    },
  })
}
