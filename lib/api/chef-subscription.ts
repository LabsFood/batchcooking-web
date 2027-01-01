'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   « Mon palier » : ce que le batch cooker paie, et comment il en change
   (`/me/chef/subscription`, MajorD 22/12).

   Montants, dates et commissions viennent de l'API : aucun écran ne les
   recalcule. Un paiement passe par la carte enregistrée, sinon par une page
   Stripe (`checkoutUrl`), d'où l'on revient par `/retour-stripe`.
   ───────────────────────────────────────────────────────────────────────────── */

export type Tier = 'tier_1' | 'tier_2' | 'tier_3' | 'tier_4'
/** `committed` : engagé 12 mois. `monthly` : sans engagement. */
export type Plan = 'committed' | 'monthly'

export interface TierPrice {
  tier: Exclude<Tier, 'tier_4'>
  tierLabel: string
  commissionBps: number
  committedMonthlyTtcCents: number
  monthlyTtcCents: number
}

export interface ChefSubscription {
  /** Éteinte : la commission de la plateforme s'applique à tous, rien ne se choisit. */
  gridActive: boolean
  tier: Tier
  tierLabel: string
  /** La commission en vigueur aujourd'hui, bienvenue comprise. */
  commissionBps: number
  welcome: { until: string; nextCommissionBps: number } | null
  subscription: {
    plan: Plan
    priceTtcCents: number
    /** `false` : noté par l'équipe, rien n'est prélevé. */
    billed: boolean
    currentPeriodEnd: string | null
    commitmentEndsAt: string | null
    /** Les mois d'engagement qu'une pause laisserait à faire. */
    commitmentMonthsLeft: number
  } | null
  cardLast4: string | null
  unpaid: { amountTtcCents: number } | null
  scheduled: { tier: Tier; tierLabel: string; plan: Plan | null; at: string } | null
  pausedAt: string | null
  resume: {
    tier: Tier
    tierLabel: string
    plan: Plan | null
    priceTtcCents: number
    dueTodayTtcCents: number
    online: boolean
    commitmentMonthsLeft: number
    commitmentEndsAt: string | null
  } | null
  confirmedBookings: number
  canChange: boolean
  canPause: boolean
  tiers: TierPrice[]
}

export interface ChangeTarget {
  tier: TierPrice['tier']
  plan?: Plan
}

/** Ce qu'un changement ferait, avant de le confirmer. */
export interface ChangePreview {
  when: 'on_payment' | 'scheduled' | 'now'
  at: string | null
  commitmentEndsAt: string | null
  creditTtcCents: number
  dueTodayTtcCents: number
  vatRateBps: number
}

interface Outcome {
  checkoutUrl: string | null
  subscription: ChefSubscription
}

const ROUTE = '/me/chef/subscription'
const retour = () =>
  `${window.location.origin}/retour-stripe?vers=/espace-chef/remuneration`

function useSubscriptionKey() {
  return [...useMeKey(), 'chef-subscription'] as const
}

export function useChefSubscription(enabled = true) {
  const apiFetch = useApiFetch()
  const key = useSubscriptionKey()
  return useQuery({
    queryKey: key,
    queryFn: () => apiFetch<ChefSubscription>(ROUTE),
    enabled,
  })
}

/** Ne se garde pas : le montant dû change avec les jours du mois déjà écoulés. */
export function useChangePreview(cible: ChangeTarget | null) {
  const apiFetch = useApiFetch()
  const key = useSubscriptionKey()
  return useQuery({
    queryKey: [...key, 'preview', cible?.tier, cible?.plan],
    queryFn: () =>
      apiFetch<ChangePreview>(
        `${ROUTE}/preview?${new URLSearchParams({ ...cible } as Record<string, string>)}`,
      ),
    enabled: cible !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

/** Range la nouvelle situation, et relit ce qui en dépend : menu, vitrine, tarifs. */
function useRanger() {
  const qc = useQueryClient()
  const meKey = useMeKey()
  const key = useSubscriptionKey()
  return (sub: ChefSubscription) => {
    qc.setQueryData(key, sub)
    qc.invalidateQueries({ queryKey: [...meKey, 'profile'] })
    qc.invalidateQueries({ queryKey: [...meKey, 'chef-onboarding'] })
    qc.invalidateQueries({ queryKey: ['pricing-rules'] })
  }
}

export function useChangeSubscription() {
  const apiFetch = useApiFetch()
  const ranger = useRanger()
  return useMutation({
    mutationFn: (cible: ChangeTarget) =>
      apiFetch<Outcome>(`${ROUTE}/change`, {
        method: 'POST',
        body: { ...cible, returnUrl: retour() },
      }),
    onSuccess: (r) => ranger(r.subscription),
  })
}

export function useCancelScheduledChange() {
  const apiFetch = useApiFetch()
  const ranger = useRanger()
  return useMutation({
    mutationFn: () => apiFetch<ChefSubscription>(`${ROUTE}/scheduled`, { method: 'DELETE' }),
    onSuccess: ranger,
  })
}

/** Le mois refusé : toujours sur la page Stripe, pour pouvoir changer de carte. */
export function usePayUnpaidMonth() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: () =>
      apiFetch<{ url: string }>(`${ROUTE}/pay`, {
        method: 'POST',
        body: { returnUrl: retour() },
      }),
  })
}

export function useConfirmSubscriptionPayment() {
  const apiFetch = useApiFetch()
  const ranger = useRanger()
  return useMutation({
    mutationFn: (sessionId: string) =>
      apiFetch<{ paid: boolean; subscription: ChefSubscription }>(`${ROUTE}/confirm`, {
        method: 'POST',
        body: { sessionId },
      }),
    onSuccess: (r) => ranger(r.subscription),
  })
}

export function usePauseActivity() {
  const apiFetch = useApiFetch()
  const ranger = useRanger()
  return useMutation({
    mutationFn: () => apiFetch<ChefSubscription>(`${ROUTE}/pause`, { method: 'POST' }),
    onSuccess: ranger,
  })
}

export function useResumeActivity() {
  const apiFetch = useApiFetch()
  const ranger = useRanger()
  return useMutation({
    mutationFn: () =>
      apiFetch<Outcome>(`${ROUTE}/resume`, { method: 'POST', body: { returnUrl: retour() } }),
    onSuccess: (r) => ranger(r.subscription),
  })
}
