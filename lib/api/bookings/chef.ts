'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from '../client'
import { useMeKey } from '../keys'
import { pushPhoto } from '../photos'
import { DELAI_RESERVATION_MS, useNumeroEnvoi } from '../numero-envoi'
import type { Booking, ChefTransition } from './types'
import { type BookingQuery, unwrap, search, PAGES_MAX } from './lecture'

/* Les prestations vues par le batch cooker (`/chef/bookings`) : lire, répondre, avancer. */

/**
 * Toutes mes prestations, page après page. L'API les rend de la plus ancienne à la
 * plus récente, 100 au plus par page : une seule page montrerait les anciennes et
 * cacherait les prochaines, et la recherche les manquerait.
 */
export function useAllChefBookings({ enabled = true }: { enabled?: boolean } = {}) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    enabled,
    queryKey: [...meKey, 'chef-bookings', 'toutes'],
    queryFn: async () => {
      const toutes: Booking[] = []
      for (let page = 1; page <= PAGES_MAX; page += 1) {
        const { data, meta } = unwrap(
          await apiFetch<unknown>(`/chef/bookings${search({ page, limit: 100 })}`),
        )
        toutes.push(...data)
        if (!meta || data.length === 0 || toutes.length >= meta.total) break
      }
      return toutes
    },
  })
}

/** `GET /chef/bookings` — mes prestations, la plus proche d'abord. */
export function useChefBookings(q: BookingQuery = {}) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef-bookings', q],
    queryFn: async () => unwrap(await apiFetch<unknown>(`/chef/bookings${search(q)}`)),
  })
}

export function useChefBooking(id: string | undefined) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef-booking', id],
    queryFn: () => apiFetch<Booking>(`/chef/bookings/${id}`),
    enabled: !!id,
    retry: false,
  })
}

/**
 * `POST /chef/bookings/{id}/accept|refuse` — répondre à une demande (CGV 5.2),
 * avant `request.acceptBy`. Accepter conclut le contrat ; refuser annule, rien
 * n'est prélevé.
 */
export function useAnswerRequest() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, accept, reason }: { id: string; accept: boolean; reason?: string }) =>
      apiFetch<Booking>(`/chef/bookings/${id}/${accept ? 'accept' : 'refuse'}`, {
        method: 'POST',
        ...(accept ? {} : { body: reason ? { reason } : {} }),
      }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'chef-booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'agenda'] })
    },
  })
}

/**
 * `POST /{me|chef}/bookings/{id}/meals/replace` — remplace un plat en conflit
 * avec une allergie déclarée après la validation du menu. Seulement ce plat-là,
 * et même sur un menu figé.
 */
export function useReplaceConflictingMeal(side: 'client' | 'chef') {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, from, to }: { id: string; from: string; to: string }) =>
      apiFetch<Booking>(`/${side === 'client' ? 'me' : 'chef'}/bookings/${id}/meals/replace`, {
        method: 'POST',
        body: { from, to },
      }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, side === 'client' ? 'booking' : 'chef-booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, side === 'client' ? 'bookings' : 'chef-bookings'] })
    },
  })
}

/**
 * `PATCH /chef/bookings/{id}` — faire avancer la prestation.
 *
 * Seul le statut : le reste appartient au client. `cooking` **est** le
 * pointage d'arrivée — l'API écrit `arrivedAt` — et n'est accepté qu'à partir
 * de deux heures avant le début.
 */
export function useAdvanceBooking() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ChefTransition }) =>
      apiFetch<Booking>(`/chef/bookings/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'chef-booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'agenda'] })
    },
  })
}

/**
 * `PUT /chef/bookings/{id}/meals` — le batch cooker change les plats (MajorD,
 * 17/12) : en attente ou confirmée, jusqu'au gel du menu, parmi ses plats
 * publiés. Le client est prévenu ; le prix ne bouge pas ; un plat gardé garde
 * ses portions. Un plat en conflit d'allergie reste au client d'accepter.
 */
export function useSetChefBookingMeals() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, mealIds }: { id: string; mealIds: string[] }) =>
      apiFetch<Booking>(`/chef/bookings/${id}/meals`, {
        method: 'PUT',
        body: { meals: mealIds.map((mealId) => ({ mealId })) },
      }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'chef-booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
      // La liste de courses suit les plats.
      qc.invalidateQueries({ queryKey: [...meKey, 'mission'] })
    },
  })
}

/**
 * Le trio habituel — ticket, transfert direct, confirmation — avec une
 * légende facultative. Le fichier ne passe jamais par l'API.
 *
 * Noter les chemins : le ticket est sur `…/photos/upload-url`, mais la
 * confirmation sur `…/photos` tout court, et non `…/photo/confirm` comme pour
 * un plat.
 */
export function useAddBookingPhoto() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()

  return useMutation({
    mutationFn: ({ id, file, caption }: { id: string; file: File; caption?: string }) =>
      pushPhoto<Booking>(apiFetch, file, {
        ticketPath: `/chef/bookings/${id}/photos/upload-url`,
        confirmPath: `/chef/bookings/${id}/photos`,
        extra: caption?.trim() ? { caption: caption.trim() } : undefined,
      }),
    onSuccess: (_b, { id }) => {
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-booking', id] })
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
    },
  })
}

export function useRemoveBookingPhoto() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, photoId }: { id: string; photoId: string }) =>
      apiFetch<unknown>(`/chef/bookings/${id}/photos/${photoId}`, { method: 'DELETE' }),
    onSuccess: (_r, { id }) => {
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-booking', id] })
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
    },
  })
}

export interface ChefBookingInput {
  serviceOfferId: string
  startsAt: string
  clientId: string
  persons?: number
  addressLine?: string
  addressCity?: string
  addressPostalCode?: string
  notes?: string
  shoppingByClient?: boolean
  extraMeals?: number
  meals?: { mealId: string; portions: number }[]
}

/**
 * `POST /chef/bookings` — proposer une prestation à un client qu'on connaît
 * déjà : quelqu'un avec qui on a une prestation passée ou une conversation.
 *
 * Elle naît `pending`, sur une de mes offres, à une heure où je suis libre.
 * **Le client l'accepte en la payant**, dans les 72 heures — ce n'est donc pas
 * une réservation imposée, c'est une proposition qui tient le créneau.
 */
export function useCreateChefBooking() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  const numeroter = useNumeroEnvoi()
  return useMutation({
    mutationFn: (input: ChefBookingInput) =>
      apiFetch<Booking>('/chef/bookings', {
        method: 'POST',
        body: numeroter(input),
        timeoutMs: DELAI_RESERVATION_MS,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-bookings'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'agenda'] })
    },
  })
}
