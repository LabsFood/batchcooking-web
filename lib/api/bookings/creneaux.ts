'use client'

import { useQuery } from '@tanstack/react-query'
import { useApiFetch, usePublicFetch } from '../client'

/* Les créneaux libres d’un batch cooker et les règles de prix. */

export interface ServiceOffer {
  id: string
  name: string | null
  durationMinutes: number
  priceCents: number
}

export interface ChefSlots {
  /** L'offre dont la durée a servi au calcul. */
  offer: ServiceOffer | null
  durationMinutes: number | null
  /** `false` : aucun horaire posé — tout créneau libre peut être demandé. */
  scheduled: boolean
  /** Débuts possibles, ISO, sur une grille de 30 minutes. */
  slots: string[]
}

/**
 * `GET /chefs/{id}/availability` — publique.
 *
 * Les créneaux sont déjà nets : horaires déclarés, moins les prestations,
 * moins les blocs. L'API ne dit jamais **ce qui** occupe un créneau. Sans
 * `offerId`, c'est l'offre active la plus chère qui sert de référence, et
 * c'est elle qu'il faudra réserver.
 *
 * Fenêtre de 31 jours au plus, `to` exclu.
 */
export function useChefSlots(
  chefId: string | undefined,
  { from, to, offerId }: { from?: string; to?: string; offerId?: string } = {},
) {
  const apiFetch = usePublicFetch()
  const p = new URLSearchParams()
  if (from) p.set('from', from)
  if (to) p.set('to', to)
  if (offerId) p.set('offerId', offerId)

  return useQuery({
    queryKey: ['chefs', chefId, 'availability', { from, to, offerId: offerId ?? '' }],
    queryFn: () => apiFetch<ChefSlots>(`/chefs/${chefId}/availability?${p.toString()}`),
    enabled: !!chefId && !!from && !!to,
    retry: false,
    staleTime: 60_000,
  })
}

export interface PricingRules {
  /** Points de base : `1500` = 15 %. */
  commissionBps: number
  taxCreditBps: number
  /** La TVA comprise dans le prix que paie le client. */
  saleVatRateBps?: number
  /** Recettes lot 6 : le plafond du Budget Courses et le forfait courses conseillé, en centimes. */
  groceries?: { budgetMaxCents: number; recommendedShoppingFeeMinCents: number }
  /** La règle de la console, suivie par une offre que le batch cooker n'a pas réglée (29/11). */
  supplements?: { includedPersons: number; extraPersonCents: number; extraMealCents: number }
}

/**
 * `GET /pricing-rules` — pour afficher un prix pendant qu'on le tape.
 *
 * Un aperçu, rien de plus : les montants qui comptent sont ceux que l'API
 * renvoie sur l'offre ou la réservation.
 */
export function usePricingRules() {
  const apiFetch = useApiFetch()
  return useQuery({
    queryKey: ['pricing-rules'],
    queryFn: () => apiFetch<PricingRules>('/pricing-rules'),
    staleTime: 60 * 60 * 1000,
  })
}

/** prix client → reste à charge après crédit d'impôt. */
export const afterTaxFromClientPrice = (clientCents: number, r: PricingRules) =>
  Math.round((clientCents * (10000 - r.taxCreditBps)) / 10000)
