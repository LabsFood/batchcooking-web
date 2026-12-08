'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DOCUMENTS_KEY } from './chef-documents'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   L'argent du batch cooker : ce qu'il encaisse, ce qu'il doit, comment il est
   payé.

   Quatre choses distinctes, que les écrans mélangeaient jusqu'ici parce qu'ils
   étaient écrits sur des données inventées :

   - **les paiements CESU** (`/me/chef/cesu-payments`) : le client paie Labs
     Food en CESU préfinancé ; le rapprochement bancaire solde la déclaration.
     Le batch cooker suit le statut, il n'a plus rien à confirmer ;
   - **les versements** (`/me/chef/payouts`) et **les autofactures**
     (`/me/chef/payout-statements`) : ce que Lab’s Food lui achète au prix net
     et lui vire (flux « prix net ») ;
   - **les factures de commission** (`/me/chef/commission-invoices`) : ce que
     Lab's Food lui facture, et les prélèvements qui vont avec ;
   - **la déclaration SAP** (`/me/chef-profile/sap`) : la voie choisie —
     déclaration NOVA en son nom, ou adhésion à une coopérative — dont
     dépendent le crédit d'impôt du client et qui émet les factures ;
   - **les circuits d'encaissement** : le compte Stripe qui reçoit les
     virements, et le mandat SEPA qui laisse prélever la commission.

   Aucun de ces quatre n'est un « solde » ni un « prochain versement » : ces
   notions n'existent pas dans l'API, et les afficher reviendrait à promettre
   une date que personne ne tient.
   ───────────────────────────────────────────────────────────────────────────── */

/* ── Les paiements CESU ────────────────────────────────────────────────────── */

export type CesuPaymentStatus = string

export interface CesuPayment {
  paymentId: string
  bookingId: string
  bookingReference: string | null
  clientName: string | null
  /** Centimes. */
  amountTtc: number
  currency: string
  /** L'émetteur des titres (Edenred, Sodexo…). */
  issuer: string
  /** `paper` ou `dematerialized` : des titres papier n'arrivent pas le même jour. */
  medium: string
  declaredAt: string
  confirmedAt: string | null
  proofUploadedAt: string | null
  rejectionReason: string | null
  /** Où en est la déclaration : `declared`, `confirmed`, `rejected`… */
  paymentStatus: string
  /** Et le règlement lui-même. */
  settlementStatus: string
  /** `true` quand c'est l'équipe qui a tranché à la place du batch cooker. */
  adminOverride: boolean
  clientProofRef: string | null
}

/** `GET /me/chef/cesu-payments` — les déclarations faites sur mes prestations. */
export function useChefCesuPayments(status?: string) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'cesu-payments', status ?? 'all'],
    queryFn: async () => {
      const res = await apiFetch<unknown>(
        `/me/chef/cesu-payments${status ? `?status=${status}` : ''}`,
      )
      return Array.isArray(res) ? (res as CesuPayment[]) : []
    },
  })
}

/* ── Les versements (« prix net ») ──────────────────────────────────────────── */

export type PayoutView = 'payable' | 'awaiting' | 'paid'

export interface ChefPayoutLine {
  id: string | null
  paymentId: string
  /** `cb` (net transféré sur le compte Stripe), `cesu`, `avance_immediate`. */
  method: string
  bookingReference: string | null
  amountTtcCents: number
  vatRateBps: number
  amountHtCents: number
  amountVatCents: number
  commissionRateBps: number
  commissionCents: number
  cesuFeeBps: number
  cesuFeeCents: number
  netCents: number
  receivedAt: string | null
  paidAt: string | null
  statementId: string | null
  /** À recevoir depuis plus de 2 jours ouvrés. */
  late?: boolean
  /** À recevoir : le dernier jour prévu (2 jours ouvrés après réception). */
  dueBy?: string | null
}

export interface ChefPayouts {
  counts: Record<PayoutView, number>
  totalNetCents: number
  lines: ChefPayoutLine[]
}

/** `GET /me/chef/payouts` — ce que Lab’s Food me doit (`payable`) ou m'a viré (`paid`). */
export function useMyPayouts(view: PayoutView, from?: string) {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'payouts', view, from ?? ''],
    queryFn: () => {
      const q = new URLSearchParams({ view })
      if (from) q.set('from', from)
      return apiFetch<ChefPayouts>(`/me/chef/payouts?${q.toString()}`)
    },
  })
}

/** Un virement Stripe du compte de versement vers la banque du batch cooker (A23). */
export interface BankPayout {
  id: string
  amountCents: number
  currency: string
  status: 'pending' | 'in_transit' | 'paid' | 'failed' | 'canceled'
  arrivalDate: string
  createdAt: string
  failureCode: string | null
}

/** `GET /me/chef/payouts/bank` — les 10 derniers virements vers la banque, lus chez Stripe. */
export function useMyBankPayouts() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'payouts', 'bank'],
    queryFn: () =>
      apiFetch<{ available: boolean; payouts: BankPayout[] }>('/me/chef/payouts/bank'),
    // Route absente d'une API plus ancienne : le bloc ne s'affiche pas, sans erreur.
    retry: false,
  })
}

export interface PayoutStatement {
  id: string
  number: string
  issuedAt: string
  netCents: number
  lines: number
}

/** `GET /me/chef/payout-statements` — mes autofactures, la plus récente d'abord. */
export function useMyPayoutStatements() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'payout-statements'],
    queryFn: async () => {
      const res = await apiFetch<unknown>('/me/chef/payout-statements')
      return Array.isArray(res) ? (res as PayoutStatement[]) : []
    },
  })
}

/** Un lien de 5 minutes vers le PDF d'une autofacture. */
export function usePayoutStatementDownload() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ url: string }>(`/me/chef/payout-statements/${id}/download`),
  })
}

export const PAYOUT_METHOD_LABEL: Record<string, string> = {
  cesu: 'CESU',
  avance_immediate: 'Avance immédiate',
  cb: 'Carte',
}

/* ── Les factures de commission ────────────────────────────────────────────── */

export interface CommissionDebit {
  id?: string
  status?: string
  attemptedAt?: string | null
  amountCents?: number
  failureReason?: string | null
}

export interface CommissionInvoice {
  id: string
  invoiceNumber: string
  periodStart: string
  periodEnd: string
  issuedAt: string
  /** Centimes. */
  amountHtCents: number
  amountVatCents: number
  amountTtcCents: number
  vatRateBps: number
  rateBps: number
  commissionsCount: number
  /** `paid`, `pending`, `failed`… */
  status: string
  /** Comment elle est encaissée : prélèvement SEPA, ou retenue. */
  collectionMethod: string
  paymentMethod: string
  debits: CommissionDebit[]
}

/** `GET /me/chef/commission-invoices` — mes factures et leurs prélèvements. */
export function useCommissionInvoices() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'commission-invoices'],
    queryFn: async () => {
      const res = await apiFetch<unknown>('/me/chef/commission-invoices')
      return Array.isArray(res) ? (res as CommissionInvoice[]) : []
    },
  })
}

/* ── La déclaration « service à la personne » ──────────────────────────────── */

/** Les deux voies possibles, telles que l'API les nomme. */
export type SapDeclarationType = 'type_a_nova' | 'type_b_cooperative'

export interface SapProfile {
  id: string
  chefProfileId: string
  declarationType: SapDeclarationType | null
  /** Voie A : le numéro de déclaration NOVA, obtenu auprès de la DDETS. */
  novaCode: string | null
  /** Voie B : la coopérative qui porte la déclaration. */
  cooperativeName: string | null
  cooperativeMembershipProof: string | null
  /** Accepter les titres CESU préfinancés. */
  acceptsCesu: boolean
  /** L'avance immédiate URSSAF, instruite par l'équipe. */
  urssafTiersPrestationStatus: string
}

export interface SapInput {
  declarationType: SapDeclarationType
  novaCode?: string | null
  cooperativeName?: string | null
  cooperativeMembershipProof?: string | null
  acceptsCesu?: boolean
}

export function useSapProfile() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'sap'],
    queryFn: () => apiFetch<SapProfile>('/me/chef-profile/sap'),
    retry: false,
  })
}

/**
 * `GET /me/chef-profile/cesu-fee` : le taux des frais de traitement et
 * d'encaissement des CESU appliqué à ce batch cooker (en points de base,
 * 1000 = 10 %). Il se calcule sur sa part après commission ; le client ne
 * paie jamais plus cher.
 */
export function useCesuFee() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'cesu-fee'],
    queryFn: () => apiFetch<{ feeBps: number }>('/me/chef-profile/cesu-fee'),
    retry: false,
  })
}

/**
 * `PATCH /me/chef-profile/sap`.
 *
 * `declarationType` est obligatoire à chaque envoi : l'API veut savoir, à
 * chaque fois, sous quelle voie on se place.
 */
export function useSaveSapProfile() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (body: SapInput) =>
      apiFetch<SapProfile>('/me/chef-profile/sap', { method: 'PATCH', body }),
    onSuccess: (s) => {
      qc.setQueryData([...meKey, 'sap'], s)
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-profile'] })
    },
  })
}

/* ── Moyens de paiement acceptés ───────────────────────────────────────────── */

/**
 * `GET /me/chef-profile/payment-methods` : ce que le batch cooker accepte en plus
 * de la carte (MajorD, 08/12). La carte est toujours acceptée, dès que le compte
 * de versement est prêt (`cardReady`). Un client ne voit que les moyens acceptés.
 */
export interface ChefPaymentMethods {
  cardReady: boolean
  cesuEnabled: boolean
  immediateAdvanceEnabled: boolean
}

export function usePaymentMethods() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'payment-methods'],
    queryFn: () => apiFetch<ChefPaymentMethods>('/me/chef-profile/payment-methods'),
    retry: false,
  })
}

/** `PATCH /me/chef-profile/payment-methods` : un interrupteur à la fois suffit. */
export function useSavePaymentMethods() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (
      body: Partial<Pick<ChefPaymentMethods, 'cesuEnabled' | 'immediateAdvanceEnabled'>>,
    ) =>
      apiFetch<ChefPaymentMethods>('/me/chef-profile/payment-methods', {
        method: 'PATCH',
        body,
      }),
    onSuccess: (m) => qc.setQueryData([...meKey, 'payment-methods'], m),
  })
}

/* ── Encaisser, et se faire prélever ───────────────────────────────────────── */

export interface StripeStatus {
  stripeAccountId: string | null
  /** Le compte peut recevoir des paiements. */
  chargesEnabled: boolean
  /** Et reverser au batch cooker. */
  payoutsEnabled: boolean
  /** Le dossier Stripe est complet. */
  detailsSubmitted: boolean
  /** Où en est le dossier, lu dans les exigences du compte. `null` : Stripe injoignable. */
  onboarding?: StripeOnboardingProgress | null
}

/** Ce que le batch cooker doit encore donner à Stripe, en quatre groupes. */
export type StripeOnboardingGroup = 'business' | 'identity' | 'bank_account' | 'terms'

export interface StripeOnboardingProgress {
  /** `not_started` : compte créé, rien saisi. `verifying` : plus rien à faire, Stripe vérifie. */
  state: 'none' | 'not_started' | 'incomplete' | 'verifying' | 'active'
  missing: StripeOnboardingGroup[]
  /** Groupes où Stripe a refusé ce qui a été envoyé. */
  withErrors: StripeOnboardingGroup[]
}

export function useStripeStatus() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'stripe-connect'],
    queryFn: () => apiFetch<StripeStatus>('/me/chef-profile/stripe-connect/status'),
    retry: false,
  })
}

/**
 * Jeton de compte Stripe v2, fait dans le navigateur avec la clé publique : une
 * plateforme établie en France ne peut pas envoyer l'e-mail du batch cooker en clair
 * à la création du compte (`account_token_required`).
 */
async function createAccountToken(email: string): Promise<string> {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  if (!key) throw new Error('L’ouverture du compte de paiement est momentanément indisponible. Réessayez plus tard ; si cela dure, écrivez-nous.')
  const res = await fetch('https://api.stripe.com/v2/core/account_tokens', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      // Même version que les appels Accounts v2 du backend (stripe-accounts-v2.ts).
      'Stripe-Version': '2026-09-30.endive',
    },
    body: JSON.stringify({ contact_email: email }),
  })
  const body = (await res.json().catch(() => null)) as {
    id?: string
    error?: { message?: string }
  } | null
  if (!res.ok || !body?.id) {
    throw new Error('Stripe, notre prestataire de paiement, n’a pas pu enregistrer vos informations. Vérifiez-les, puis réessayez.')
  }
  return body.id
}

/**
 * `POST …/stripe-connect/link` — un lien d'inscription à usage unique. `email` à la
 * première fois seulement : le backend crée alors le compte à partir du jeton.
 */
export function useStripeLink() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: async (email?: string) =>
      apiFetch<{ url?: string | null }>('/me/chef-profile/stripe-connect/link', {
        method: 'POST',
        body: email ? { accountToken: await createAccountToken(email) } : {},
      }),
  })
}

/** `POST …/stripe-connect/dashboard-link` — l'accès à mon tableau de bord Stripe (dossier complet). */
export function useStripeDashboardLink() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: () =>
      apiFetch<{ url?: string | null }>('/me/chef-profile/stripe-connect/dashboard-link', {
        method: 'POST',
      }),
  })
}

export interface SepaMandate {
  /** `pending` · `active` · `revoked` (banque ou batch cooker) · `failed`. */
  status: string
  ibanLast4: string | null
  signedAt: string | null
}

export function useSepaMandate() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'sepa-mandate'],
    queryFn: () => apiFetch<SepaMandate>('/me/chef-profile/sepa-mandate'),
    retry: false,
  })
}

/**
 * `POST …/sepa-mandate/checkout` — la page Stripe où le batch cooker saisit son
 * IBAN et signe. L'IBAN ne passe jamais par nous. Stripe le renvoie ensuite sur
 * `returnUrl` avec `?mandat=signe&session_id=…`, ou `?mandat=annule`.
 *
 * L'ancien `…/setup-intent` rendait un secret à confirmer avec Stripe Elements,
 * que cet écran n'a jamais intégré : aucun mandat ne pouvait être signé.
 */
export function useSepaMandateCheckout() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: (returnUrl: string) =>
      apiFetch<{ url?: string | null }>('/me/chef-profile/sepa-mandate/checkout', {
        method: 'POST',
        body: { returnUrl },
      }),
  })
}

/**
 * `POST …/sepa-mandate/confirm` — au retour de Stripe : active le mandat tout de
 * suite, sans attendre le webhook. Le rappeler ne change rien.
 */
export function useConfirmSepaMandate() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (sessionId: string) =>
      apiFetch<SepaMandate>('/me/chef-profile/sepa-mandate/confirm', {
        method: 'POST',
        body: { sessionId },
      }),
    onSuccess: (mandat) => {
      qc.setQueryData([...meKey, 'sepa-mandate'], mandat)
      // Le mandat signé rejoint le dossier, et les commissions dues partent.
      qc.invalidateQueries({ queryKey: DOCUMENTS_KEY })
      qc.invalidateQueries({ queryKey: [...meKey, 'commission-invoices'] })
    },
  })
}

/* ── Mise en forme ─────────────────────────────────────────────────────────── */

export const moneyCents = (cents?: number | null) =>
  cents == null || !Number.isFinite(cents)
    ? null
    : (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

export const SAP_LABEL: Record<SapDeclarationType, string> = {
  type_a_nova: 'Déclaration à mon nom (NOVA)',
  // Ouverte par la candidature seulement (08/12) : la coopérative justifie la déclaration,
  // Lab’s Food facture comme pour tous.
  type_b_cooperative: 'Couvert par votre coopérative',
}

/** Les statuts que l'API rend, dits en français. Un inconnu passe tel quel. */
const STATUT: Record<string, string> = {
  declared: 'Déclaré par le client',
  confirmed: 'Confirmé',
  rejected: 'Refusé',
  pending: 'En attente',
  settled: 'Réglé',
  unsettled: 'Pas encore réglé',
  paid: 'Payée',
  failed: 'Échec',
  active: 'Actif',
  revoked: 'Révoqué',
  none: 'Aucun',
  approved: 'Approuvé',
  refused: 'Refusé',
  /* Les trois valeurs réellement envoyées par l'API pour l'habilitation URSSAF. `not_started` manquait : un batch cooker sans
     démarche lisait « not_started » à l'écran. Les deux clefs suivantes ne
     viennent d'aucune réponse de l'API — elles datent d'un vocabulaire inventé
     côté console — mais rien ne coûte à les garder le temps qu'un relevé
     confirme qu'aucun écran ne les attend. */
  not_started: 'Pas de démarche',
  not_requested: 'Non demandée',
  requested: 'Demandée',
}

export const statutLabel = (s?: string | null) => (s ? (STATUT[s] ?? s) : '—')
