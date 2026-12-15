'use client'

/* ─────────────────────────────────────────────────────────────────────────────
   Demandes sur-mesure et offres — couche API des espaces client et chef.

   Le client décrit ce qu'il veut, le batch cooker propose son prix (en net),
   le client accepte : c'est l'acceptation qui crée la prestation. Une seule
   offre est en attente à la fois ; les précédentes restent dans `offers`.

   Les montants sont en centimes. Le client ne reçoit jamais `netCents` ni
   `commissionBps` : ces champs n'existent que côté batch cooker.
   ───────────────────────────────────────────────────────────────────────────── */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { track } from '@/lib/analytics'
import { useMeKey } from './keys'

// ── Types (miroir de `LF-BackEnd/apps/src/modules/quotes/quote.views.ts`) ──

export type QuoteStatus =
  | 'submitted'
  | 'in_review'
  | 'quoted'
  | 'accepted'
  | 'declined'
  | 'chef_declined'
  | 'cancelled'
  /**
   * Classée sans suite par Lab's Food — arrivé le 17/10.
   *
   * Ce n'est ni un refus du client (`declined`), ni son retrait
   * (`cancelled`) : c'est la maison qui ne donne pas suite. L'offre qui
   * attendait est retirée, et rien ne se rouvre.
   */
  | 'closed'

export type OfferStatus = 'sent' | 'viewed' | 'accepted' | 'declined' | 'expired' | 'withdrawn'

export type TimeSlot = 'morning' | 'afternoon' | 'evening'

/** Un plat de l'offre (décision du 15/11) : seul le batch cooker en ajoute. */
export interface OfferDish {
  id: string
  name: string
  description: string | null
  imageUrl: string | null
  /** Écrit en quelques mots pour cette demande : pas de recette, jamais vérifié. */
  express: boolean
  /** Le menu avec lequel il vient ; `null` : ajouté seul. */
  menu: { id: string; title: string } | null
  allergens: string[]
  allergensNone: boolean
  allergensVerified: boolean
}

/**
 * Les plats de l'offre face aux allergies du client (profil et mots de la
 * demande). Un avertissement, jamais un refus : on invite à en parler.
 */
export interface OfferAllergy {
  check: 'verified' | 'unverified'
  reasons: ('ALLERGIES_NOT_DECLARED' | 'ALLERGENS_UNVERIFIED' | 'ALLERGEN_CONFLICT' | 'CUSTOM_ALLERGIES')[]
  conflicts: { mealId: string; allergens: string[] }[]
}

export interface QuoteOffer {
  id: string
  status: OfferStatus
  clientPriceCents: number
  afterTaxCreditCents: number
  /** HT, taux et montant de TVA du prix client. `null` sur une offre antérieure au 14/12, absents d'une API plus ancienne. */
  htCents?: number | null
  vatRateBps?: number | null
  vatCents?: number | null
  /** Côté batch cooker uniquement. */
  netCents?: number
  commissionBps?: number
  proposedDate: string | null
  proposedTimeSlot: TimeSlot | null
  conditions: string | null
  validUntil: string
  viewedAt: string | null
  decidedAt: string | null
  declineReason: string | null
  createdAt: string
  /** Absent sur une API antérieure au 15/11 : lire `offer.dishes ?? []`. */
  dishes?: OfferDish[]
  /** `null` quand l'offre n'a pas de plat. */
  allergy?: OfferAllergy | null
}

export interface Quote {
  id: string
  reference: string
  status: QuoteStatus
  title: string
  persons: number
  mealsCount: number
  cuisine: string
  diet: string[]
  allergies: string[]
  brief: string
  desiredDate: string | null
  timeSlot: TimeSlot | null
  /** Côté batch cooker, `line` reste `null` tant que l'offre n'est pas acceptée. */
  address: { line: string | null; city: string | null; postalCode: string | null }
  budgetCents: number | null
  /** Offre libre : le batch cooker l'a proposée, le client n'avait rien demandé. Absent d'une API antérieure au 14/12. */
  proposedByChef?: boolean
  /** Absent côté client. Nom abrégé et coordonnées masquées avant acceptation. */
  client?: { id: string; name: string; email: string | null; phone: string | null }
  chef: {
    userId: string
    chefProfileId: string
    displayName: string
    city: string | null
    avatarUrl: string | null
  } | null
  chefDeclinedAt: string | null
  offers: QuoteOffer[]
  activeOffer: QuoteOffer | null
  booking: { id: string; reference: string | null; startsAt: string; endsAt: string } | null
  createdAt: string
  updatedAt: string
}

export interface CreateQuoteInput {
  title: string
  chefProfileId?: string
  desiredDate: string
  timeSlot: TimeSlot
  persons: number
  mealsCount: number
  cuisine: string
  diet?: string[]
  allergies?: string[]
  brief: string
  addressLine: string
  addressCity: string
  addressPostalCode: string
  budgetCents?: number
}

export interface ExpressDishInput {
  name: string
  description?: string
  /** Codes des 14 allergènes réglementés que le batch cooker sait présents. */
  allergens?: string[]
}

/**
 * Une offre libre (14/12) : le batch cooker écrit ce qu'un client écrit dans une
 * demande, sans régimes ni adresse (celle du profil du client), et la chiffre
 * dans le même envoi.
 */
export interface CreateFreeOfferInput
  extends Omit<CreateOfferInput, 'proposedDate' | 'proposedTimeSlot'> {
  clientId: string
  title: string
  desiredDate: string
  timeSlot: TimeSlot
  persons: number
  mealsCount: number
  cuisine: string
  brief: string
}

export interface CreateOfferInput {
  netCents: number
  validityDays?: number
  conditions?: string
  proposedDate?: string
  proposedTimeSlot?: TimeSlot
  /** Plats publiés du batch cooker, et plats express non retirés de cette demande. */
  dishIds?: string[]
  /** Menus publiés du batch cooker : chacun apporte ses plats. */
  menuIds?: string[]
  expressDishes?: ExpressDishInput[]
}

/** Les plafonds de l'API (`quote.rules.ts`), répétés pour le message. */
export const MAX_OFFER_DISHES = 30
export const MAX_EXPRESS_DISHES = 10

/** Un plat express encore à garder ou retirer. */
export interface ExpressDish {
  id: string
  name: string
  description: string | null
  allergens: string[]
  createdAt: string
  request: { id: string; reference: string; title: string } | null
  prestation: { id: string; reference: string | null; status: string; startsAt: string } | null
  /** `null` : le batch cooker peut décider maintenant. */
  decisionBlockedBy: 'OFFER_PENDING' | 'PRESTATION_PENDING' | null
}

export interface PricingRules {
  commissionBps: number
  taxCreditBps: number
  /** TVA que le vendeur facture au foyer (10 % en « prix net »). Absente d'une API plus ancienne : 0. */
  saleVatRateBps?: number
}

// ── Règles de prix ──

/** Le taux en vigueur, réglé par l'équipe. Sert à afficher le calcul en direct. */
export function usePricingRules() {
  const apiFetch = useApiFetch()
  return useQuery({
    // Même clé que `usePricingRules` de `bookings.ts` : une seule lecture pour la même route.
    queryKey: ['pricing-rules'],
    queryFn: () => apiFetch<PricingRules>('/pricing-rules'),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Du net du batch cooker au prix client — le même calcul que l'API
 * (`priceOffer`) : la commission est prise sur le prix client. Sert d'aperçu ;
 * le montant qui fait foi est celui que l'API renvoie avec l'offre.
 */
export function previewOffer(netCents: number, rules: PricingRules) {
  const vatRateBps = rules.saleVatRateBps ?? 0
  const htCents = Math.round((netCents * 10_000) / (10_000 - rules.commissionBps))
  const clientPriceCents = Math.round((htCents * (10_000 + vatRateBps)) / 10_000)
  return {
    htCents,
    vatRateBps,
    vatCents: clientPriceCents - htCents,
    /** Prix TTC : ce que paie le client. */
    clientPriceCents,
    /** La part de Lab’s Food, hors taxes. */
    commissionCents: htCents - netCents,
    afterTaxCreditCents: Math.round((clientPriceCents * (10_000 - rules.taxCreditBps)) / 10_000),
  }
}

// ── Côté client ──

export function useMyQuotes() {
  const apiFetch = useApiFetch()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'quotes'],
    queryFn: () => apiFetch<Quote[]>('/me/quotes'),
  })
}

/** Remet à jour les deux listes après une action : demandes, et agenda si une prestation est née. */
function useRefreshQuotes(scope: 'quotes' | 'chef-quotes') {
  const queryClient = useQueryClient()
  const me = useMeKey()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [...me, scope] })
    void queryClient.invalidateQueries({ queryKey: [...me, 'dashboard'] })
  }
}

export function useCreateQuote() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('quotes')
  return useMutation({
    mutationFn: (input: CreateQuoteInput) =>
      apiFetch<Quote>('/quotes', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

/** Ouvrir une demande, c'est lire son offre : l'API la passe de `sent` à `viewed`. */
export function useMarkQuoteSeen() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: (quoteId: string) => apiFetch<Quote>(`/me/quotes/${quoteId}`),
  })
}

export function useAcceptOffer() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('quotes')
  return useMutation({
    mutationFn: ({
      quoteId,
      offerId,
      consents,
    }: {
      quoteId: string
      offerId: string
      consents?: import('./contract').ContractConsents
    }) =>
      apiFetch<Quote>(`/me/quotes/${quoteId}/offers/${offerId}/accept`, {
        method: 'POST',
        body: consents ? { consents } : {},
      }),
    // L'acceptation crée la prestation : même événement que le formulaire de
    // réservation, pour que le tunnel compte toutes les réservations.
    onSuccess: () => track('booking_requested', { origine: 'offre' }),
    // Une offre échue ou déjà traitée : la liste affichée n'est plus la bonne.
    onSettled: refresh,
  })
}

export function useDeclineOffer() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('quotes')
  return useMutation({
    mutationFn: ({ quoteId, offerId, reason }: { quoteId: string; offerId: string; reason?: string }) =>
      apiFetch<Quote>(`/me/quotes/${quoteId}/offers/${offerId}/decline`, {
        method: 'POST',
        body: reason ? { reason } : {},
      }),
    onSettled: refresh,
  })
}

/** Retirer sa demande. Refusé une fois l'offre acceptée (`409`). */
export function useCancelQuote() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('quotes')
  return useMutation({
    mutationFn: (quoteId: string) => apiFetch<Quote>(`/me/quotes/${quoteId}`, { method: 'DELETE' }),
    onSettled: refresh,
  })
}

// ── Côté batch cooker ──

export function useChefQuotes() {
  const apiFetch = useApiFetch()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'chef-quotes'],
    queryFn: () => apiFetch<Quote[]>('/me/chef/quotes'),
  })
}

export function useSendOffer() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('chef-quotes')
  return useMutation({
    mutationFn: ({ quoteId, ...input }: CreateOfferInput & { quoteId: string }) =>
      apiFetch<Quote>(`/me/chef/quotes/${quoteId}/offers`, { method: 'POST', body: input }),
    onSettled: refresh,
  })
}

export function useSendFreeOffer() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('chef-quotes')
  return useMutation({
    mutationFn: (input: CreateFreeOfferInput) =>
      apiFetch<Quote>('/me/chef/quotes', { method: 'POST', body: input }),
    onSettled: refresh,
  })
}

export function useWithdrawOffer() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('chef-quotes')
  return useMutation({
    mutationFn: ({ quoteId, offerId }: { quoteId: string; offerId: string }) =>
      apiFetch<Quote>(`/me/chef/quotes/${quoteId}/offers/${offerId}/withdraw`, { method: 'POST' }),
    onSettled: refresh,
  })
}

/** Les plats express encore à garder ou retirer. */
export function useMyExpressDishes() {
  const apiFetch = useApiFetch()
  const me = useMeKey()
  return useQuery({
    queryKey: [...me, 'express-dishes'],
    queryFn: () => apiFetch<ExpressDish[]>('/me/express-dishes'),
  })
}

/** Garder (brouillon dans « Mes plats ») ou retirer (archivé) un plat express. */
export function useDecideExpressDish() {
  const apiFetch = useApiFetch()
  const queryClient = useQueryClient()
  const me = useMeKey()
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'kept' | 'dropped' }) =>
      apiFetch<{ id: string; decision: 'kept' | 'dropped' }>(`/me/express-dishes/${id}/decision`, {
        method: 'POST',
        body: { decision },
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [...me, 'express-dishes'] })
      // « Mes plats » (`useDishes`, clé `['me', 'dishes']`) : un plat gardé y entre.
      void queryClient.invalidateQueries({ queryKey: ['me', 'dishes'] })
    },
  })
}

/** Décliner la demande : elle quitte la liste et l'équipe la confie à quelqu'un d'autre. */
export function useDeclineQuote() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshQuotes('chef-quotes')
  return useMutation({
    mutationFn: ({ quoteId, reason }: { quoteId: string; reason?: string }) =>
      apiFetch<Quote>(`/me/chef/quotes/${quoteId}/decline`, {
        method: 'POST',
        body: reason ? { reason } : {},
      }),
    onSettled: refresh,
  })
}

// ── Mise en forme ──

export const SLOT_LABEL: Record<TimeSlot, string> = {
  morning: 'Matin (9 h – 13 h)',
  afternoon: 'Après-midi (14 h – 18 h)',
  evening: 'Soir (18 h – 22 h)',
}

export const centsToEuros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })

/** `2026-11-10` → « 10 novembre ». Une date de calendrier, sans fuseau. */
export const dayLabel = (isoDay: string) =>
  new Date(`${isoDay.slice(0, 10)}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
