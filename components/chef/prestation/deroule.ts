import { hour, sessionStepsClosed, type Booking, type BookingStatus } from '@/lib/api/bookings'

/* ─────────────────────────────────────────────────────────────────────────────
   Le déroulé d’une prestation, en cinq étapes (06/12, N° 2b).

   Les étapes sont celles du statut renvoyé par l’API, dans l’ordre :
   Confirmée → Courses → Arrivée → Réalisée → Terminée. Courses et Arrivée
   (en cuisine) durent : on les montre « en cours » tant que le statut y est.
   Confirmée et Réalisée sont des instants : la prochaine étape prend le relais.
   Rien de plus que ce que l’API renvoie déjà (statut, dates, pointage).
   ───────────────────────────────────────────────────────────────────────────── */

export type EtatEtape = 'fait' | 'en-cours' | 'a-venir' | 'client' | 'manque'

export interface Etape {
  statut: Extract<BookingStatus, 'confirmed' | 'shopping' | 'cooking' | 'delivered' | 'completed'>
  label: string
  detail: string
  etat: EtatEtape
}

const ORDRE = ['confirmed', 'shopping', 'cooking', 'delivered', 'completed'] as const

const jourCourt = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Paris',
  })

/** Deux heures avant le début : le pointage d’arrivée s’ouvre (règle de l’API). */
const ouvertureArrivee = (b: Booking) =>
  hour(new Date(new Date(b.startsAt).getTime() - 2 * 3600_000).toISOString())

/**
 * Les cinq étapes et leur état, ou `null` quand la prestation n’a pas de déroulé à
 * montrer (en attente, annulée, en litige).
 */
export function deroule(b: Booking, now = new Date()): Etape[] | null {
  const position = ORDRE.indexOf(b.status as (typeof ORDRE)[number])
  if (position < 0) return null
  const datePassee = sessionStepsClosed(b, now)
  const commencee = now.getTime() >= new Date(b.startsAt).getTime()

  // L'étape où l'on en est : la durée en cours, sinon la suivante à venir.
  let courante: number
  if (b.status === 'completed') courante = ORDRE.length
  else if (b.status === 'shopping' || b.status === 'cooking') courante = position
  else if (b.status === 'confirmed') courante = b.shoppingByClient || commencee ? 2 : 1
  else courante = position + 1

  const etat = (i: number): EtatEtape => {
    if (ORDRE[i] === 'shopping' && b.shoppingByClient) return 'client'
    // Restée « confirmée » une fois la session commencée : les courses n'ont pas été pointées.
    if (ORDRE[i] === 'shopping' && b.status === 'confirmed' && commencee) return 'a-venir'
    if (datePassee && ORDRE[i] === 'cooking') return 'manque'
    if (i < courante) return 'fait'
    if (i === courante && !datePassee) return 'en-cours'
    return 'a-venir'
  }

  const confirmee = b.contract?.concludedAt ?? b.createdAt ?? null
  return [
    {
      statut: 'confirmed',
      label: 'Confirmée',
      detail: confirmee ? jourCourt(confirmee) : '',
      etat: etat(0),
    },
    {
      statut: 'shopping',
      label: 'Courses',
      detail: b.shoppingByClient
        ? 'faites par le client'
        : b.status === 'shopping' && !datePassee
          ? 'en cours'
          : etat(1) === 'fait'
            ? 'faites'
            : commencee
              ? 'non pointées'
              : 'avant la session',
      etat: etat(1),
    },
    {
      statut: 'cooking',
      label: 'Arrivée',
      detail: b.arrivedAt
        ? `pointée à ${hour(b.arrivedAt)}`
        : datePassee
          ? 'non pointée'
          : `${jourCourt(b.startsAt)}, dès ${ouvertureArrivee(b)}`,
      etat: etat(2),
    },
    {
      statut: 'delivered',
      label: 'Réalisée',
      detail: 'plats cuisinés et rangés',
      etat: etat(3),
    },
    {
      statut: 'completed',
      label: 'Terminée',
      detail: b.status === 'completed' ? 'clôturée' : 'clôturée par vous ou le client',
      etat: etat(4),
    },
  ]
}

/** « Étape 3 sur 5 » : la place de l’étape que le bouton va poser. */
export const rangEtape = (statut: BookingStatus) =>
  ORDRE.indexOf(statut as (typeof ORDRE)[number]) + 1

export const NOMBRE_ETAPES = ORDRE.length
