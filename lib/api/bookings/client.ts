'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from '../client'
import { useMeKey } from '../keys'
import { DELAI_RESERVATION_MS, useNumeroEnvoi } from '../numero-envoi'
import type { Booking, RequestPaymentMethod } from './types'
import { type BookingQuery, unwrap, search, PAGES_MAX } from './lecture'

/* Les prestations vues par le client (`/me/bookings`) : lire, réserver, modifier, annuler. */

/** `GET /me/bookings` — mes commandes, la plus récente d'abord. */
export function useMyBookings(q: BookingQuery = {}) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'bookings', q],
    queryFn: async () => unwrap(await apiFetch<unknown>(`/me/bookings${search(q)}`)),
  })
}

/**
 * Toutes mes sessions, page après page (refonte du 01/12) : la recherche de
 * « Mes sessions » porte sur tout l'historique, pas seulement les 50 premières.
 * Même clé de départ que `useMyBookings` : les invalidations les touchent toutes.
 */
export function useAllMyBookings() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'bookings', 'toutes'],
    queryFn: async () => {
      const toutes: Booking[] = []
      for (let page = 1; page <= PAGES_MAX; page += 1) {
        const { data, meta } = unwrap(await apiFetch<unknown>(`/me/bookings${search({ page, limit: 100 })}`))
        toutes.push(...data)
        if (!meta || data.length === 0 || toutes.length >= meta.total) break
      }
      return toutes
    },
  })
}

export function useMyBooking(id: string | undefined) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'booking', id],
    queryFn: () => apiFetch<Booking>(`/me/bookings/${id}`),
    enabled: !!id,
    retry: false,
  })
}

export interface NewBooking {
  serviceOfferId: string
  startsAt: string
  persons?: number
  addressLine?: string
  addressCity?: string
  addressPostalCode?: string
  notes?: string
  shoppingByClient?: boolean
  meals?: { mealId: string; portions?: number }[]
  /** Les plats signalés (allergènes) que le client réserve quand même. */
  acknowledgedMealIds?: string[]
  /** Le menu de la semaine d'où vient la réservation : ses « J'ai déjà » suivent. */
  mealPlanId?: string
  /** CGV V1 : les cases cochées, exigées à partir du 21/11/2026. */
  consents?: import('../contract').ContractConsents
  /**
   * CGV V1 5.1 : le moyen choisi maintenant, payé après la session. Avec lui la
   * réservation est une **demande** : carte enregistrée ensuite, le batch cooker
   * accepte sous 48 h, rien n'est prélevé avant la fin de la session.
   */
  paymentMethod?: RequestPaymentMethod
  /** Un code promo ou de parrainage (23/12), sur le total TTC. */
  promoCode?: string
  /** Garder pour plus tard la réduction gagnée en parrainant. */
  skipReduction?: boolean
  /** Les cartes cadeaux du compte paient d'abord. */
  useGiftCard?: boolean
  /**
   * Sessions régulières (27/12) : cette session est la première, les créneaux suivants
   * sont gardés. `moved` : la date choisie à la place d'un jour prévu.
   */
  repeat?: { everyWeeks: 1 | 2 | 4; moved?: { plannedOn: string; startsAt: string }[] }
}

/** `GET /chefs/{id}/payment-methods` — les moyens que ce batch cooker accepte. */
export function useChefPaymentMethods(chefProfileId: string | undefined) {
  const apiFetch = useApiFetch()
  return useQuery({
    queryKey: ['chef-payment-methods', chefProfileId],
    queryFn: () =>
      apiFetch<{ card: boolean; urssaf: boolean; cesu: boolean }>(
        `/chefs/${chefProfileId}/payment-methods`,
      ),
    enabled: !!chefProfileId,
  })
}

/**
 * `POST /me/bookings/{id}/card` — la page Stripe qui enregistre la carte (rien
 * n'est prélevé). Enregistrer la carte envoie la demande au batch cooker.
 */
export function useStartBookingCard() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: ({ id, successUrl, cancelUrl }: { id: string; successUrl: string; cancelUrl: string }) =>
      apiFetch<{ sessionId: string; url: string }>(`/me/bookings/${id}/card`, {
        method: 'POST',
        body: { successUrl, cancelUrl },
      }),
  })
}

/** `POST /me/bookings/{id}/card/confirm` — au retour de Stripe. */
export function useConfirmBookingCard() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, sessionId }: { id: string; sessionId: string }) =>
      apiFetch<Booking>(`/me/bookings/${id}/card/confirm`, {
        method: 'POST',
        body: { sessionId },
      }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
    },
  })
}

/** Les URL de retour de la page carte : le détail de la session. */
export function bookingCardUrls(id: string) {
  const base = `${window.location.origin}/espace-client/commandes/${id}`
  return {
    successUrl: `${base}?carte=ok&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${base}?carte=annulee`,
  }
}

/**
 * `POST /me/bookings` — réserver.
 *
 * Avec `paymentMethod`, la prestation naît `pending` en **demande** : carte à
 * enregistrer, puis réponse du batch cooker sous 48 h. Le créneau doit être libre
 * (`GET /chefs/{id}/availability`), et l'API le revérifie — `409` sinon.
 */
export function useCreateBooking() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  const numeroter = useNumeroEnvoi()
  return useMutation({
    mutationFn: (body: NewBooking) =>
      apiFetch<Booking>('/me/bookings', {
        method: 'POST',
        body: numeroter(body),
        timeoutMs: DELAI_RESERVATION_MS,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'meal-plan'] })
      // Le code est utilisé, le solde de la carte cadeau a baissé.
      qc.invalidateQueries({ queryKey: [...meKey, 'codes'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'checkout-price'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'series'] })
      return qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
    },
  })
}

export interface BookingPatch {
  startsAt?: string
  persons?: number
  addressLine?: string
  addressCity?: string
  addressPostalCode?: string
  notes?: string
  shoppingByClient?: boolean
  meals?: { mealId: string; portions?: number }[]
  /** `cancelled` tant que rien n'est payé ; `completed` après livraison. */
  status?: 'cancelled' | 'completed'
}

/** `PATCH /me/bookings/{id}` — les détails ne se changent que sur un `pending`. */
export function useUpdateMyBooking() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: BookingPatch }) =>
      apiFetch<Booking>(`/me/bookings/${id}`, { method: 'PATCH', body: patch }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'booking', b.id], b)
      qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
    },
  })
}

/**
 * `GET /me/bookings/{id}/calendar.ics`
 *
 * La route exige le jeton, donc un simple lien ne suffit pas : on récupère le
 * fichier avec le client authentifié, puis on le remet au navigateur. Le
 * client bas niveau rend le texte brut quand ce n'est pas du JSON — c'est
 * exactement ce cas.
 *
 * Retélécharger la même prestation **met à jour le même événement** dans
 * l'agenda : l'`UID` du fichier ne change pas.
 */
export function useBookingIcs() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: async ({ id, reference }: { id: string; reference?: string | null }) => {
      const ics = await apiFetch<string>(`/me/bookings/${id}/calendar.ics`)
      if (typeof ics !== 'string' || !ics.includes('BEGIN:VCALENDAR')) {
        throw new Error("Le fichier reçu n'est pas un calendrier.")
      }
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `${reference ?? 'prestation'}.ics`
      a.click()
      URL.revokeObjectURL(url)
    },
  })
}

/** Ce que coûterait une annulation maintenant (CGV art. 16), HT, taux et TTC de l'API. */
export interface CancellationTerms {
  charge: boolean
  reason: string | null
  shareBps: number
  amountTtcCents: number
  vatRateBps: number | null
  amountHtCents: number
  amountVatCents: number
  halfFrom: string
  fullFrom: string
  card: { brand: string | null; last4: string | null } | null
}

export function useCancellationTerms(id: string, enabled: boolean) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'cancellation-terms', id],
    queryFn: () => apiFetch<CancellationTerms>(`/me/bookings/${id}/cancellation-terms`),
    enabled,
    // Le montant change à 48 h et à 24 h : relu à chaque ouverture.
    staleTime: 0,
  })
}

/** Annuler (17/12) : le montant affiché est renvoyé, le motif grave suspend le débit 5 jours. */
export function useCancelMyBooking() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({
      id,
      acknowledgedCancellationCents,
      seriousReason,
    }: {
      id: string
      acknowledgedCancellationCents?: number
      seriousReason?: string
    }) =>
      apiFetch<Booking>(`/me/bookings/${id}`, {
        method: 'PATCH',
        body: {
          status: 'cancelled',
          ...(acknowledgedCancellationCents != null && { acknowledgedCancellationCents }),
          ...(seriousReason && { seriousReason }),
        },
      }),
    onSuccess: (b) => {
      qc.setQueryData([...meKey, 'booking', b.id], b)
      void qc.invalidateQueries({ queryKey: [...meKey, 'bookings'] })
      void qc.invalidateQueries({ queryKey: [...meKey, 'booking', b.id] })
    },
  })
}

/** Régler des frais d'annulation refusés sur la carte : la page Stripe. */
export function useCancellationFeeCheckout() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: ({ id, successUrl, cancelUrl }: { id: string; successUrl: string; cancelUrl: string }) =>
      apiFetch<{ sessionId: string; url: string }>(`/me/bookings/${id}/cancellation-fee/checkout`, {
        method: 'POST',
        body: { successUrl, cancelUrl },
      }),
  })
}
