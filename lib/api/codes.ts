'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch as appel, ApiError, useApiFetch } from './client'
import { useMeKey } from './keys'
import { codePropre, type CodesEnLigne } from '@/lib/codes'
import type { OfferPrice } from './service-offers'

/* ─────────────────────────────────────────────────────────────────────────────
   Codes promo, parrainage et cartes cadeaux (MajorD, 23/12).

   Rien n'est calculé ici : le récapitulatif d'une réservation, code et carte
   compris, vient ligne par ligne de `POST /me/checkout/price`. Le code complet
   d'une carte cadeau n'est jamais renvoyé, seulement ses quatre derniers
   caractères.
   ───────────────────────────────────────────────────────────────────────────── */

export type CodeKind = 'percent' | 'amount' | 'commission'

/** La réduction d'une réservation. `code` vaut `null` pour une réduction gagnée en parrainant. */
export interface Reduction {
  source: string
  kind: CodeKind
  /** Points de base pour un pourcentage (500 = 5 %), centimes pour un montant. */
  value: number
  code: string | null
  amountCents: number
}

export interface GiftCardUse {
  last4: string
  usedCents: number
  balanceAfterCents: number
}

/** Le prix d'une réservation, avec son code et ses cartes cadeaux. */
export interface CheckoutPrice extends OfferPrice {
  grossTtcCents: number
  reduction: Reduction | null
  totalTtcCents: number
  totalHtCents: number
  vatRateBps: number
  vatCents: number
  giftCards: GiftCardUse[]
  giftCents: number
  /** Ce qui reste à payer par carte, CESU ou avance immédiate. */
  toPayCents: number
  /** Le crédit d'impôt sur cette part seulement. */
  taxCreditCents: number
}

export interface CheckoutQuery {
  serviceOfferId: string
  persons?: number
  extraMeals?: number
  shoppingByClient?: boolean
  addressCity?: string
  promoCode?: string
  skipReduction?: boolean
  useGiftCard?: boolean
}

export interface MyCodes {
  referral: {
    code: string
    refereeBps: number
    sponsorBps: number
    total: number
    people: {
      id: string
      name: string
      sessionAt: string | null
      settledAt: string | null
      rewardBps: number
      reward: 'pending' | 'available' | 'used'
    }[]
  }
  waitingReduction: { source: string; kind: CodeKind; value: number } | null
  giftCards: {
    balanceCents: number
    cards: { last4: string; buyerName: string; balanceCents: number; expiresAt: string }[]
    movements: {
      id: string
      kind: 'added' | 'spent' | 'returned' | 'refunded' | 'expired'
      amountCents: number
      at: string
      session: { startsAt: string; reference: string | null } | null
    }[]
  }
  blockedUntil: string | null
}

export interface ChefCodes {
  code: string
  clientRefereeBps: number
  chefRefereeBps: number
  sponsorBps: number
  people: number
  rewards: number
  leftThisMonth: number
}

/** « 5 % », « 7,5 % ». */
export const pourcent = (bps: number) =>
  `${(bps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`

/** « Code NOEL10 (− 5 %) », « Réduction parrainage (− 5 %) ». */
export const reductionLabel = (r: Pick<Reduction, 'code' | 'kind' | 'value' | 'source'>) =>
  `${r.code ? `Code ${r.code}` : r.source === 'referral_sponsor' ? 'Réduction de parrainage' : 'Réduction offerte'}${
    r.kind === 'percent' ? ` (− ${pourcent(r.value)})` : ''
  }`

/** Trop d'essais : la saisie est bloquée jusqu'à cette heure. `null` pour un autre refus. */
export const bloqueJusqua = (e: unknown): string | null => {
  const body = e instanceof ApiError ? (e.body as { code?: string; blockedUntil?: string } | null) : null
  return body?.code === 'CODE_ATTEMPTS_BLOCKED' ? (body.blockedUntil ?? null) : null
}

/** `GET /codes/online`, sans compte. Tant que l'API n'a pas répondu, rien n'est proposé. */
export function useCodesEnLigne() {
  return useQuery({
    queryKey: ['codes-en-ligne'],
    queryFn: () => appel<CodesEnLigne>('/codes/online', { token: null }),
    staleTime: 5 * 60_000,
  })
}

/** `GET /me/codes` */
export function useMyCodes() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'codes'],
    queryFn: () => apiFetch<MyCodes>('/me/codes'),
  })
}

/** `POST /me/gift-cards` : ajoute une carte cadeau à mon compte. */
export function useAddGiftCard() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<{ last4: string; balanceCents: number; expiresAt: string }>('/me/gift-cards', {
        method: 'POST',
        body: { code: codePropre(code) },
      }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'codes'] })
      qc.invalidateQueries({ queryKey: [...meKey, 'checkout-price'] })
    },
  })
}

/** `POST /me/checkout/price` : le récapitulatif, relu à chaque choix. Rien n'est écrit. */
export function useCheckoutPrice(demande: CheckoutQuery | null) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  const cle = [...meKey, 'checkout-price', demande?.serviceOfferId ?? null] as const
  return useQuery({
    queryKey: [...cle, demande],
    queryFn: () =>
      apiFetch<CheckoutPrice>('/me/checkout/price', { method: 'POST', body: demande }),
    enabled: !!demande,
    staleTime: 60_000,
    // Un code refusé ne se rejoue pas : chaque essai compte.
    retry: false,
    // L'ancien total reste affiché le temps de la réponse, pour la même formule.
    placeholderData: (avant, requete) =>
      requete?.queryKey[cle.length - 1] === demande?.serviceOfferId ? avant : undefined,
  })
}

/** Vérifie un code promo ou de parrainage sur la réservation en cours. */
export function useCheckPromoCode() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: (demande: CheckoutQuery) =>
      apiFetch<CheckoutPrice>('/me/checkout/price', { method: 'POST', body: demande }),
  })
}

/** `GET /me/chef/codes` : le code de parrainage du batch cooker. */
export function useChefCodes() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef-codes'],
    queryFn: () => apiFetch<ChefCodes>('/me/chef/codes'),
  })
}

/* ── L'achat d'une carte cadeau, sans compte ───────────────────────────────── */

export const CARTE_CADEAU = { minCents: 3_000, maxCents: 30_000, messageMax: 400 } as const

export interface AchatCarte {
  amountCents: number
  recipientName: string
  recipientEmail: string
  buyerName: string
  buyerEmail: string
  message?: string
  /** `YYYY-MM-DD` ; absent : dès que possible. */
  sendOn?: string
  returnUrl: string
}

export function useAcheterCarte() {
  return useMutation({
    mutationFn: (body: AchatCarte) =>
      appel<{ url: string }>('/gift-cards', { method: 'POST', body, token: null }),
  })
}

export function useCartePayee(sessionId: string | null) {
  return useQuery({
    queryKey: ['gift-card-paid', sessionId],
    queryFn: () =>
      appel<{ paid: boolean; amountCents: number; recipientName: string; sendOn: string | null }>(
        `/gift-cards/confirm?sessionId=${encodeURIComponent(sessionId!)}`,
        { token: null },
      ),
    enabled: !!sessionId,
    // Stripe confirme en quelques secondes : on relit tant que ce n'est pas payé.
    refetchInterval: (q) => (q.state.data?.paid || q.state.dataUpdateCount > 10 ? false : 3000),
  })
}
