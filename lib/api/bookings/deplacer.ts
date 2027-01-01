'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useApiFetch } from '../client'
import { track } from '@/lib/analytics'
import { useMeKey } from '../keys'
import type { RescheduleReason, Reschedule } from './types'

/* Déplacer une session, et répondre à la proposition d’un batch cooker. */

/**
 * Un déplacement change la prestation, ses listes et l'agenda : rien d'autre.
 * Toute la racine du compte était invalidée, `/me` et la messagerie compris.
 */
function invalidateReschedule(qc: QueryClient, meKey: readonly unknown[]) {
  for (const k of ['bookings', 'booking', 'chef-bookings', 'chef-booking', 'agenda']) {
    void qc.invalidateQueries({ queryKey: [...meKey, k] })
  }
}

/**
 * Une prestation confirmée se déplace quand un côté propose et l'autre
 * confirme (17/12) : à plus de 48 h, un report par partie, 48 h pour répondre ;
 * à moins de 48 h et jusqu'à 2 h avant, un seul report tardif, 12 h pour répondre.
 * L'heure est libre, à l'heure pile ; seule une autre prestation du batch cooker
 * la bloque. Sans réponse, la prestation garde son heure.
 */
export function useProposeReschedule(side: 'client' | 'chef') {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  const racine = side === 'chef' ? '/chef/bookings' : '/me/bookings'
  return useMutation({
    mutationFn: ({
      id,
      startsAt,
      reason,
      reasonNote,
    }: {
      id: string
      startsAt: string
      reason: RescheduleReason
      reasonNote?: string
    }) =>
      apiFetch<Reschedule>(`${racine}/${id}/reschedule`, {
        method: 'POST',
        body: { startsAt, reason, ...(reason === 'other' && { reasonNote }) },
      }),
    onSuccess: () => invalidateReschedule(qc, meKey),
  })
}

export function useAnswerReschedule(side: 'client' | 'chef') {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  const racine = side === 'chef' ? '/chef/bookings' : '/me/bookings'
  return useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string
      /** `withdrawn` n'est permis qu'à celui qui a proposé. */
      decision: 'accepted' | 'declined' | 'withdrawn'
    }) =>
      apiFetch<Reschedule>(`${racine}/${id}/reschedule`, {
        method: 'PATCH',
        body: { decision },
      }),
    onSuccess: () => invalidateReschedule(qc, meKey),
  })
}

/**
 * `POST /me/bookings/{id}/proposal/accept|decline` — répondre à la proposition
 * d'un batch cooker. Accepter coche les cases du contrat (CGV 5.1) et confirme
 * la session, réglée après la séance ; refuser l'annule, rien n'est dû.
 */
export function useAnswerProposal() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({
      id,
      accept,
      consents,
    }: {
      id: string
      accept: boolean
      consents?: import('../contract').ContractConsents
    }) =>
      apiFetch<unknown>(`/me/bookings/${id}/proposal/${accept ? 'accept' : 'decline'}`, {
        method: 'POST',
        body: accept ? (consents ?? {}) : {},
      }),
    onSuccess: (_data, { accept }) => {
      // Accepter confirme la session : elle compte comme une réservation dans le tunnel.
      if (accept) track('booking_requested', { origine: 'proposition' })
      invalidateReschedule(qc, meKey)
    },
  })
}

/**
 * Les autres prestations du batch cooker sur une journée (17/12) : les heures
 * qu'un report ne peut pas prendre. Rien d'autre n'est lu de son agenda.
 */
export function useRescheduleBusy(
  side: 'client' | 'chef',
  id: string,
  from: string | null,
  to: string | null,
) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  const racine = side === 'chef' ? '/chef/bookings' : '/me/bookings'
  return useQuery({
    queryKey: [...meKey, 'reschedule-busy', side, id, from, to],
    queryFn: () =>
      apiFetch<{ busy: { startsAt: string; endsAt: string }[] }>(
        `${racine}/${id}/reschedule/busy?from=${encodeURIComponent(from!)}&to=${encodeURIComponent(to!)}`,
      ),
    enabled: !!from && !!to,
  })
}
