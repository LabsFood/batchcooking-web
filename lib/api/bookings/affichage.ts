import type {
  BookingStatus,
  RescheduleReason,
  Reschedule,
  Booking,
  ProposalState,
  RequestPaymentMethod,
  RequestState,
  ChefTransition,
} from './types'

/* Ce que les écrans disent d’une prestation : statuts, étiquettes, dates et montants. */

export const RESCHEDULE_REASON_LABEL: Record<RescheduleReason, string> = {
  health: 'Santé',
  family: 'Imprévu familial',
  travel: 'Déplacement',
  other: 'Autre',
}

/** Le motif tel qu'on le lit : « Autre : travaux » quand il est précisé. */
export function reasonLabel(r: Pick<Reschedule, 'reason' | 'reasonNote'>): string | null {
  if (!r.reason) return null
  return r.reason === 'other' && r.reasonNote
    ? `Autre : ${r.reasonNote}`
    : RESCHEDULE_REASON_LABEL[r.reason]
}

export const PAYMENT_METHOD_LABEL: Record<RequestPaymentMethod, string> = {
  cb: 'Carte bancaire',
  avance_immediate: 'Avance immédiate URSSAF',
  cesu: 'CESU préfinancé',
}

export const REQUEST_STATE_LABEL: Record<RequestState, string> = {
  awaiting_card: 'Carte bancaire à enregistrer',
  awaiting_chef: 'En attente du batch cooker',
  accepted: 'Acceptée',
  refused: 'Refusée',
  expired: 'Sans réponse',
}

/** Une proposition du batch cooker (15/12), lue par chaque côté. */
export const PROPOSAL_STATE_LABEL: Record<
  Exclude<ProposalState, 'accepted'>,
  { client: string; chef: string }
> = {
  awaiting: { client: 'À accepter', chef: 'Proposée' },
  declined: { client: 'Refusée', chef: 'Refusée par le client' },
  expired: { client: 'Sans réponse', chef: 'Sans réponse' },
}

/**
 * Une demande annulée avant toute réponse : ni refus, ni silence du batch cooker
 * (cahier du 23/12). L'API n'a pas de « annulée par » et rend alors `refused` ou
 * `expired` : un refus porte sa date, un délai dépassé a sa limite derrière lui.
 *
 * Reste un cas indécidable ici : annulée par le client, relue après la limite de
 * réponse. Elle se lit « Sans réponse » tant que l'API ne dit pas qui a annulé.
 */
export function annuleeAvantReponse(b: Pick<Booking, 'status' | 'request'>, maintenant = new Date()): boolean {
  if (b.status !== 'cancelled' || !b.request) return false
  const { state, refusedAt, acceptBy } = b.request
  if (state === 'refused') return !refusedAt
  return state === 'expired' && !!acceptBy && new Date(acceptBy) > maintenant
}

/** L'étiquette d'une prestation : l'état de la demande tant qu'elle n'est pas acceptée. */
export function bookingLabel(
  b: Pick<Booking, 'status' | 'request' | 'proposal'>,
  side: 'client' | 'chef' = 'client',
): string {
  const proposition = b.proposal?.state
  if (proposition && proposition !== 'accepted' && (b.status === 'pending' || b.status === 'cancelled')) {
    return PROPOSAL_STATE_LABEL[proposition][side]
  }
  const state = b.request?.state
  if (state && state !== 'accepted' && (b.status === 'pending' || b.status === 'cancelled')) {
    if (side === 'chef' && state === 'awaiting_chef') return 'À accepter'
    if (side === 'client' && b.request?.neverSent) return 'Non envoyée'
    if (annuleeAvantReponse(b)) return bookingStatusText(b.status)
    return REQUEST_STATE_LABEL[state]
  }
  return bookingStatusText(b.status)
}

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'À régler',
  confirmed: 'Confirmée',
  shopping: 'Courses en cours',
  cooking: 'En cuisine',
  // « Réalisée », pas « Livrée » : la session a eu lieu, rien n'est livré (29/11).
  delivered: 'Réalisée',
  completed: 'Terminée',
  cancelled: 'Annulée',
  disputed: 'En litige',
}

export const bookingStatusText = (s?: string | null) =>
  s ? (BOOKING_STATUS_LABEL[s as BookingStatus] ?? s) : 'Statut inconnu'

/**
 * La famille d'état d'une prestation, pour son étiquette (`.status` dans
 * `globals.css`). Chaque écran avait sa table de couleurs : la même prestation
 * était verte sur une page et grise sur l'autre.
 *
 * En attente : à traiter. En cours : tout va bien. Finie : neutre, c'est de
 * l'histoire. Annulée ou en litige : rouge.
 */
const BOOKING_STATUS_TONE: Record<BookingStatus, string> = {
  pending: 'status-warn',
  confirmed: 'status-ok',
  shopping: 'status-ok',
  cooking: 'status-ok',
  delivered: '',
  completed: '',
  cancelled: 'status-bad',
  disputed: 'status-bad',
}

export const bookingStatusTone = (s?: string | null) =>
  s ? (BOOKING_STATUS_TONE[s as BookingStatus] ?? '') : ''

/** Ce qui n'est pas encore de l'historique. */
export const BOOKING_OPEN: BookingStatus[] = [
  'pending',
  'confirmed',
  'shopping',
  'cooking',
  'delivered',
]

export const isBookingOpen = (b: Booking) => BOOKING_OPEN.includes(b.status)

const ARRIVEE: { status: ChefTransition; label: string; hint: string } = {
  status: 'cooking',
  label: 'Je suis arrivé·e',
  hint: "L'heure est enregistrée et fait foi. Possible à partir de deux heures avant le début.",
}

/**
 * La date est passée (06/12, même règle que l'API, `SESSION_DATE_PASSED`) : plus de
 * courses une fois la session commencée, plus d'arrivée une fois la session finie.
 * Le batch cooker signale alors ce qui s'est passé à Lab's Food.
 */
export function sessionStepsClosed(b: Pick<Booking, 'status' | 'endsAt'>, now = new Date()) {
  return (
    (b.status === 'confirmed' || b.status === 'shopping') &&
    now.getTime() >= new Date(b.endsAt).getTime()
  )
}

/** La transition suivante que le batch cooker peut poser, s'il y en a une. */
export function nextTransition(b: Booking, now = new Date()): {
  status: ChefTransition
  label: string
  hint: string
} | null {
  const commencee = now.getTime() >= new Date(b.startsAt).getTime()
  const arrivee = sessionStepsClosed(b, now) ? null : ARRIVEE
  switch (b.status) {
    case 'confirmed':
      // Le client fait ses courses : il n'y a pas d'étape courses à annoncer (29/11).
      // La session a commencé : trop tard pour les courses, reste l'arrivée (06/12).
      if (b.shoppingByClient || commencee) return arrivee
      return {
        status: 'shopping',
        label: 'Je commence les courses',
        hint: 'Le client voit que sa prestation est lancée.',
      }
    case 'shopping':
      return arrivee
    case 'cooking':
      return {
        status: 'delivered',
        label: 'La session est réalisée',
        hint: 'Le client peut alors clôturer la prestation.',
      }
    case 'delivered':
      return {
        status: 'completed',
        label: 'Clôturer la prestation',
        hint: 'Chacun des deux côtés peut la clôturer.',
      }
    default:
      return null
  }
}

export const bookingPortions = (b: Booking) =>
  (b.meals ?? []).reduce((n, m) => n + (m.portions ?? 0), 0)

export const bookingMealNames = (b: Booking) =>
  (b.meals ?? []).map((m) => m.name).filter((n): n is string => Boolean(n))

/** « 9900 » → « 99 € ». `null` reste `null`. */
export function euros(centimes?: number | null): string | null {
  if (centimes == null || !Number.isFinite(centimes)) return null
  return (centimes / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  })
}

export const longDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'Europe/Paris',
      })
    : null

export const shortDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        timeZone: 'Europe/Paris',
      })
    : null

export const hour = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : null

/**
 * « 9 h → 12 h ». L'API renvoie déjà `timeSlot` calculé dans le bon fuseau :
 * on le préfère, et on retombe sur les deux bornes s'il manque.
 */
export function slot(b: Booking): string | null {
  if (b.timeSlot) return b.timeSlot.replace('-', ' → ')
  const debut = hour(b.startsAt)
  if (!debut) return null
  const fin = hour(b.endsAt)
  return fin ? `${debut} → ${fin}` : debut
}
