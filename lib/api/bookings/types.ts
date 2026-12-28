import type { AllergyCheck, AllergyReason } from '../types'

/* Les types d’une prestation, tels que `/me/bookings` et `/chef/bookings` les rendent. */

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'shopping'
  | 'cooking'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed'

export interface BookingMeal {
  mealId: string
  name?: string | null
  portions: number
  /** Version de recette épinglée quand le menu a été écrit (lot 3). */
  recipeVersion?: number | null
  /** Lot 3 : les allergènes du plat à ce moment-là, gardés pour cette prestation. `null` : pas encore figés. */
  allergensSnapshot?: string[] | null
  pinnedAt?: string | null
  /** Le client a accepté l'alerte allergène de ce plat, à cette date (29/11). */
  allergyAckAt?: string | null
}

export interface BookingPhoto {
  id: string
  url: string
  caption?: string | null
  createdAt?: string
}

/** Pourquoi on déplace (17/12) : montré à l'autre partie et à l'équipe. */
export type RescheduleReason = 'health' | 'family' | 'travel' | 'other'

export interface Reschedule {
  id: string
  /** `admin` : l'équipe Lab’s Food a déplacé la prestation (sans limite, 17/12). */
  proposedBy: 'client' | 'chef' | 'admin'
  from: string
  to: string
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'expired'
  /** `late` : proposé à moins de 48 h du début (lot 2), 12 h pour répondre. */
  kind?: 'standard' | 'late'
  reason?: RescheduleReason | null
  reasonNote?: string | null
  expiresAt: string | null
  decidedAt: string | null
  proposedAt?: string
}

/** Frais d'annulation tardive (CGV art. 16) : montants figés à l'annulation. */
export interface CancellationCharge {
  id: string
  status: 'due' | 'processing' | 'paid' | 'failed' | 'waived'
  shareBps: number
  baseCents: number
  amountTtcCents: number
  vatRateBps: number | null
  amountHtCents: number
  amountVatCents: number
  cancelledAt: string
  waivedAt: string | null
  /** Motif grave déclaré : rien n'est débité avant cette date (art. 16.5). */
  holdUntil: string | null
  claimedReason?: string | null
}

/** Une prestation, telle que `/me/bookings` et `/chef/bookings` la rendent. */
export interface Booking {
  id: string
  reference: string | null
  status: BookingStatus
  startsAt: string
  endsAt: string
  /** Jour de calendrier, `YYYY-MM-DD` — déjà en heure de Paris. */
  bookingDate?: string | null
  /** « 09:00-12:00 », calculé par l'API dans le bon fuseau. */
  timeSlot?: string | null
  persons?: number | null
  addressLine?: string | null
  city?: string | null
  notes?: string | null
  shoppingByClient?: boolean | null
  /** Centimes — la prestation seule, sans les courses. */
  priceCents: number
  /**
   * Le frais de courses, séparé depuis le 17/10.
   *
   * Facturé seulement si l'offre inclut les courses **et** que le client ne
   * les fait pas lui-même. Il ouvre droit au crédit d'impôt : il se montre
   * sur sa propre ligne, jamais fondu dans le prix.
   */
  shoppingFeeCents?: number | null
  /** Les suppléments, à part du prix de la formule : personnes et plats en plus. */
  extraPersonsCents?: number | null
  extraMealsCents?: number | null
  /** Les portions au-delà de celles que l'offre couvre (29/11). */
  extraPortionsCents?: number | null
  /** Recettes lot 4 : le batch cooker a confirmé les courses, et le total du ticket s'il l'a saisi. */
  groceriesValidatedAt?: string | null
  groceriesAmountCents?: number | null
  /** Ce que le client paie : prestation + courses. */
  amountTtc: number
  /** Après crédit d'impôt — **calculé par l'API**, plus par nous. */
  amountAfterTax: number
  /** Le total avant la réduction d'un code (23/12) ; `amountTtc` est déjà réduit. */
  grossTtcCents?: number
  reduction?: import('../codes').Reduction | null
  /** Les cartes cadeaux qui paient une part, et ce qui reste à payer. */
  giftCards?: { last4: string; amountCents: number; balanceCents: number }[]
  giftCents?: number
  toPayCents?: number
  /** Le crédit d'impôt sur ce qui reste à payer seulement. */
  taxCreditCents?: number
  currency: string
  /** Pointage d'arrivée du batch cooker. */
  arrivedAt?: string | null
  createdAt?: string
  mealsCount?: number | null
  client?: { id: string; name: string | null; avatarUrl?: string | null } | null
  chef?: {
    id: string
    displayName: string | null
    legalIdentity?: import('../contract').ChefLegalIdentity | null
  } | null
  serviceOffer?: { id: string; name: string | null } | null
  /** Moyens que ce client peut utiliser avec ce batch cooker. */
  paymentMethods?: string[] | null
  paidCents?: number | null
  /** Vue batch cooker seulement. */
  netCents?: number | null
  collectedNetCents?: number
  commissionCents?: number | null
  /** Vrai tant que la prestation n'est pas entièrement payée. */
  commissionEstimated?: boolean | null
  meals?: BookingMeal[] | null
  photos?: BookingPhoto[] | null
  reschedule?: Reschedule | null
  /** Détail : les reports, du plus récent au plus ancien (équipe comprise). */
  rescheduleHistory?: Reschedule[]
  /** Détail : ce qui reste possible — un report ordinaire par partie, un tardif par prestation. */
  rescheduleAllowance?: { client: boolean; chef: boolean; late: boolean }
  /** Détail : les jours où une nouvelle heure peut tomber maintenant ; `null` : plus de report. */
  rescheduleWindow?: { kind: 'standard' | 'late'; earliest: string; latest: string } | null
  /** Détail : les frais d'une annulation tardive, s'il y en a. */
  cancellationCharge?: CancellationCharge | null
  /** Vue batch cooker : ce que le client ne peut pas manger. */
  allergies?: string[] | null
  diets?: string[] | null
  /** Vue batch cooker, détail : « Votre cuisine » du client ; `equipment` à `null` sans réponse. */
  kitchen?: {
    equipment: { code: string; label: string; available: boolean }[] | null
    notes: string | null
  }
  /** Vue batch cooker, détail : « À prévoir pour la prochaine session », ses notes reprises ici. */
  clientNotes?: { id: string; text: string; createdAt: string }[]
  /** Recettes lot 1 : `verified` seulement quand plus rien n'est à vérifier à la main. */
  allergyCheck?: AllergyCheck
  allergyCheckReasons?: AllergyReason[]
  /**
   * Détail seulement : les plats qui contiennent un allergène du client. À remplacer,
   * sauf `acknowledged` : le client les a réservés en connaissance de cause.
   */
  allergyConflicts?: { mealId: string; allergens: string[]; acknowledged?: boolean }[]
  /** Lot 3 : à 72 h du début (24 h après une confirmation tardive, au plus tard 12 h avant), les plats ne se modifient plus (`MENU_FROZEN`). Calculé par l'API. */
  menuFrozen?: boolean
  frozenSince?: string
  /** CGV V1, détail seulement : les cases cochées et la conclusion. */
  contract?: import('../contract').BookingContract
  /** CGV V1, vue client : le droit de rétractation. */
  withdrawal?: import('../contract').BookingWithdrawal | null
  /** Liste : la date d'envoi de la rétractation. */
  withdrawnAt?: string | null
  /** CGV V1, vue client : les documents du contrat. */
  documents?: {
    kind: import('../contract').BookingDocumentKind
    filename: string
    /** Courses annulées (06/12) : le mandat de débours est révoqué. */
    revokedAt?: string
  }[]
  /** Recettes lot 6 : où en sont les courses payées à part ; `null` sans mandat. */
  groceries?: {
    status: string
    budgetCents: number
    guaranteed: boolean
    receiptsSubmittedAt: string | null
    capturedCents: number | null
    /** Courses annulées (06/12) : le bandeau rouge de la prestation. */
    cancelledAt?: string | null
  } | null
  /**
   * CGV V1 (décision du 19/11) : la demande de réservation. Le moyen choisi à la
   * réservation, la carte enregistrée, et la réponse du batch cooker (48 h).
   * `null` pour une réservation de l'ancien modèle (« le paiement confirme »).
   */
  request?: BookingRequest | null
  /**
   * Proposition d'un batch cooker (MajorD, 15/12) : le client l'accepte ou la
   * refuse avant `acceptBy` (72 h, au plus tard 12 h avant le début). Acceptée,
   * elle est confirmée et se règle après la séance. `null` sinon.
   */
  proposal?: BookingProposal | null
  /** Liste et détail (27/12) : la session fait partie de sessions régulières. `weekday` 0 : lundi. */
  series?: { id: string; everyWeeks: number; weekday: number } | null
  /** Vue batch cooker (06/12) : son dernier « Signaler un problème », `null` sans. */
  issue?: import('../signalements').BookingIssue | null
}

export type ProposalState = 'awaiting' | 'accepted' | 'declined' | 'expired'

export interface BookingProposal {
  state: ProposalState | null
  acceptBy: string
  acceptedAt: string | null
  /** Le batch cooker fait les courses : le mandat de débours est demandé à l'acceptation. */
  chefShops?: boolean
}

export type RequestPaymentMethod = 'cb' | 'avance_immediate' | 'cesu'

export type RequestState = 'awaiting_card' | 'awaiting_chef' | 'accepted' | 'refused' | 'expired'

/** `authentication` : la vérification 3D Secure n'a pas abouti. */
export type CardFailureReason = 'authentication' | 'declined' | 'other'

export interface BookingRequest {
  paymentMethod: RequestPaymentMethod
  state: RequestState | null
  /**
   * Annulée avant que la carte soit enregistrée : le batch cooker ne l'a jamais reçue,
   * alors que `state` dit `refused` (23/12). Absent d'une API plus ancienne.
   */
  neverSent?: boolean
  /** Jusqu'à quand la carte peut être enregistrée ; `null` ensuite. */
  cardDeadline?: string | null
  /** Le dernier refus de la banque, tant qu'aucune carte n'est enregistrée. */
  cardFailure?: { at: string; reason: CardFailureReason } | null
  card: { brand: string | null; last4: string } | null
  requestedAt: string | null
  /** La limite de réponse du batch cooker : 48 h après la demande, au plus tard le début. */
  acceptBy: string | null
  acceptedAt: string | null
  refusedAt: string | null
  refusalReason: string | null
  /** Quand le prix est prélevé (CGV 7.3) : la fin de la session, ou l'acceptation si elle est proche. */
  chargeAt: string | null
  chargedAt: string | null
}

export interface PageMeta {
  page: number
  limit: number
  total: number
  totalPages?: number
  hasNextPage?: boolean
  hasPreviousPage?: boolean
}

/** Les transitions que le batch cooker peut poser lui-même. */
export type ChefTransition =
  | 'shopping'
  | 'cooking'
  | 'delivered'
  | 'completed'
  | 'cancelled'
