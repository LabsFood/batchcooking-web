'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch, usePublicFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   Les avis clients (FLOW-06, CGU art. 9).

   Un avis appartient à une prestation réalisée (`completed` ou `delivered`) :
   son client le laisse une fois, dans les 30 jours. Il est publié tout de suite,
   avec le prénom, la date de la prestation et « Avis vérifié », et ne se modifie
   plus. Le batch cooker répond une fois, ou le signale ; seule l'équipe le masque,
   avec un motif. La moyenne vient de l'API, à partir de 3 avis publiés.
   ───────────────────────────────────────────────────────────────────────────── */

export interface Review {
  id: string
  rating: number
  comment: string | null
  authorFirstName: string
  /** La fin de la prestation, ISO. */
  prestationDate: string
  createdAt: string
  verified: true
  reply: { body: string; createdAt: string } | null
}

export const REPORT_REASONS = {
  defamation: 'Propos diffamatoires',
  off_topic: 'Contenu étranger à la prestation',
  personal_data: 'Données personnelles',
  abusive: 'Propos injurieux',
} as const
export type ReportReason = keyof typeof REPORT_REASONS

/** Ce que le batch cooker voit d'un avis le concernant. */
export interface ReceivedReview extends Review {
  status: 'published' | 'hidden'
  report: {
    reason: ReportReason
    detail: string | null
    createdAt: string
    decidedAt: string | null
  } | null
}

export interface ReviewSummary {
  rating: number | null
  reviewCount: number
}

interface Page<T> {
  data: T[]
  meta: { page: number; total: number; hasNextPage: boolean }
}

/** `GET /chefs/{id}/reviews` — public : les avis publiés, du plus récent au plus ancien. */
export function useChefReviews(chefId: string | undefined, limit = 2) {
  const apiFetch = usePublicFetch()
  return useQuery({
    queryKey: ['chefs', chefId, 'reviews', limit],
    queryFn: () =>
      apiFetch<Page<Review> & { summary: ReviewSummary }>(
        `/chefs/${chefId}/reviews?limit=${limit}`,
      ),
    enabled: !!chefId,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}

export interface BookingReviewState {
  canReview: boolean
  reason: 'not_done' | 'reviewed' | 'closed' | null
  /** Le dernier jour pour noter, ISO ; null si la prestation n'a pas eu lieu. */
  until: string | null
  chefName: string
  review: ReceivedReview | null
}

/** `GET /me/bookings/{id}/review` — mon avis sur une prestation, et si je peux l'écrire. */
export function useBookingReview(bookingId: string | undefined, enabled = true) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'booking', bookingId, 'review'],
    queryFn: () => apiFetch<BookingReviewState>(`/me/bookings/${bookingId}/review`),
    enabled: !!bookingId && enabled,
    retry: false,
  })
}

/** `POST /me/bookings/{id}/review` — `409` si déjà noté, hors délai ou pas réalisée. */
export function useCreateReview(bookingId: string) {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (body: { rating: number; comment?: string }) =>
      apiFetch<ReceivedReview>(`/me/bookings/${bookingId}/review`, { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'booking', bookingId, 'review'] })
    },
  })
}

export interface ReceivedReviews extends Page<ReceivedReview> {
  summary: ReviewSummary & { distribution: Record<'1' | '2' | '3' | '4' | '5', number> }
}

/** `GET /me/reviews/received` — les avis du batch cooker, masqués compris. */
export function useReceivedReviews(page = 1) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'reviews-received', page],
    queryFn: () => apiFetch<ReceivedReviews>(`/me/reviews/received?page=${page}&limit=20`),
  })
}

/** Répondre (une fois) ou signaler (une fois) un avis reçu. */
export function useReviewAction() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (
      action:
        | { kind: 'reply'; id: string; body: string }
        | { kind: 'report'; id: string; reason: ReportReason; detail: string },
    ) =>
      action.kind === 'reply'
        ? apiFetch<ReceivedReview>(`/me/reviews/${action.id}/reply`, {
            method: 'POST',
            body: { body: action.body },
          })
        : apiFetch<ReceivedReview>(`/me/reviews/${action.id}/report`, {
            method: 'POST',
            body: { reason: action.reason, detail: action.detail },
          }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'reviews-received'] })
    },
  })
}

const DATE = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/** « 18/11/2026 ». */
export const reviewDate = (iso: string) => DATE.format(new Date(iso))

/** « 4,8 ». */
export const ratingLabel = (rating: number) =>
  rating.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
