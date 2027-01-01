import { hour, slot, type Booking, type CardFailureReason } from '@/lib/api/bookings'

/**
 * « Et maintenant ? » : la suite d'une session, en phrases (maquette piste B,
 * MajorD, 06/12). Chaque étape dit ce qui est fait, ce qui se passe et ce qui
 * vient ; aucune ne promet ce que l'API ne dit pas.
 */

export type EtatEtape = 'fait' | 'encours' | 'avenir' | 'stop'

export interface Etape {
  cle: string
  titre: string
  texte?: string
  etat: EtatEtape
  /** L'étape demande un geste du client : enregistrer sa carte. */
  action?: 'carte'
  /** Le texte du bouton, à défaut « Enregistrer ma carte ». */
  bouton?: string
}

/** Pourquoi la banque a refusé la carte, et quoi faire. */
const REFUS_CARTE: Record<CardFailureReason, string> = {
  authentication:
    'La vérification de votre banque (3D Secure) n’a pas abouti. Ouvrez votre application bancaire pour la valider.',
  declined: 'Votre banque a refusé cette carte. Essayez une autre carte ou contactez votre banque.',
  other: 'Cette carte n’a pas pu être enregistrée. Vérifiez ses informations ou essayez une autre carte.',
}

/** Réserver de nouveau : même batch cooker, mêmes plats. */
export function refaireHref(b: Booking): string | null {
  if (!b.chef?.id) return null
  const plats = (b.meals ?? []).map((m) => m.mealId).filter(Boolean)
  const p = new URLSearchParams({ chef: b.chef.id })
  if (plats.length) p.set('meals', plats.join(','))
  return `/espace-client/reservation?${p}`
}

export const longDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : null

/** « jeudi 17 décembre », sans l'année : la session est proche. */
export const jourCourt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
    : null

const quand = (iso: string | null) => (iso ? `${jourCourt(iso)} à ${hour(iso)}` : '')

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** « Visa •••• 4242 ». */
export function carteLabel(card: { brand: string | null; last4: string } | null | undefined) {
  if (!card) return null
  return `${card.brand ? majuscule(card.brand) : 'Carte'} •••• ${card.last4}`
}

/** « 3 heures », « 2 h 30 », « 45 minutes ». */
export function duree(debut?: string | null, fin?: string | null): string | null {
  if (!debut || !fin) return null
  const minutes = Math.round((new Date(fin).getTime() - new Date(debut).getTime()) / 60000)
  if (!Number.isFinite(minutes) || minutes <= 0) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} minutes`
  if (m === 0) return `${h} heure${h > 1 ? 's' : ''}`
  return `${h} h ${String(m).padStart(2, '0')}`
}

/** La session est arrêtée : annulée ou en litige. */
export const estArretee = (b: Booking) => b.status === 'cancelled' || b.status === 'disputed'

/** Le prix est réglé en entier. */
export const estReglee = (b: Booking) =>
  !!b.request?.chargedAt || (!!b.paidCents && !!b.amountTtc && b.paidCents >= b.amountTtc)

const SESSION_A_VENIR = ['pending', 'confirmed', 'shopping', 'cooking']

/** Les étapes d'une demande (CGV V1) : carte, réponse, session, paiement. */
function etapesDemande(b: Booking): Etape[] {
  const r = b.request!
  const chef = b.chef?.displayName ?? 'Votre batch cooker'
  const carte = carteLabel(r.card)
  const fini = b.status === 'delivered' || b.status === 'completed'
  const reglee = estReglee(b)

  const etapes: Etape[] = []

  // 1. La carte.
  if (r.state === 'awaiting_card' && r.cardFailure) {
    etapes.push({
      cle: 'carte',
      titre: 'Réessayez avec votre carte ou une autre',
      etat: 'encours',
      action: 'carte',
      bouton: 'Réessayer',
      texte: `${REFUS_CARTE[r.cardFailure.reason] ?? REFUS_CARTE.other}${
        r.cardDeadline ? ` Votre créneau est gardé jusqu’à ${hour(r.cardDeadline)}.` : ''
      }`,
    })
  } else if (r.state === 'awaiting_card') {
    etapes.push({
      cle: 'carte',
      titre: 'Enregistrez votre carte',
      etat: 'encours',
      action: 'carte',
      /* Une carte est demandée même quand le moyen choisi n'en est pas une. Sans
         un mot là-dessus, choisir les titres CESU puis se retrouver sur Stripe
         donne l'impression qu'on va les prélever. */
      texte:
        r.paymentMethod === 'cesu'
          ? 'Une carte est demandée même en réglant en titres CESU : rien n’est prélevé dessus, elle couvre un éventuel solde et sert de secours. Sans carte dans l’heure, la demande est abandonnée.'
          : r.paymentMethod === 'avance_immediate'
            ? 'Une carte est demandée même avec l’avance immédiate : rien n’est prélevé dessus, elle sert de secours si la prise en charge URSSAF n’aboutit pas. Sans carte dans l’heure, la demande est abandonnée.'
            : 'Rien n’est prélevé maintenant : la carte sert au paiement après la session. Sans carte dans l’heure, la demande est abandonnée.',
    })
  } else {
    etapes.push({
      cle: 'carte',
      titre: 'Votre carte est enregistrée',
      etat: 'fait',
      texte: `${carte ? `${carte}. ` : ''}${
        r.paymentMethod !== 'cb'
          ? 'Elle sert de secours : rien n’y est prélevé.'
          : reglee
            ? 'Le paiement a été lancé.'
            : 'Rien n’a été prélevé.'
      }`,
    })
  }

  // 2. La réponse du batch cooker.
  if (r.state === 'awaiting_card') {
    etapes.push({
      cle: 'reponse',
      titre: `${chef} répond sous 48 heures`,
      etat: 'avenir',
      texte: 'La demande lui part dès que la carte est enregistrée.',
    })
  } else if (r.state === 'awaiting_chef') {
    etapes.push({
      cle: 'reponse',
      titre: `${chef} répond sous 48 heures`,
      etat: 'encours',
      texte: `${r.acceptBy ? `Au plus tard le ${quand(r.acceptBy)}. ` : ''}Sa réponse s’affichera ici et dans vos notifications. Sans réponse, la demande est annulée.`,
    })
  } else if (r.state === 'refused') {
    etapes.push({
      cle: 'reponse',
      titre: `${chef} ne peut pas assurer cette session`,
      etat: 'stop',
      texte: `Rien n’a été prélevé.${r.refusalReason ? ` Son message : « ${r.refusalReason} »` : ''}`,
    })
    return etapes
  } else if (r.state === 'expired') {
    etapes.push({
      cle: 'reponse',
      titre: 'Demande restée sans réponse',
      etat: 'stop',
      texte: 'Le délai de 48 heures est passé : la demande est annulée et rien n’a été prélevé.',
    })
    return etapes
  } else {
    etapes.push({
      cle: 'reponse',
      titre: `${chef} a accepté`,
      etat: 'fait',
      texte: r.acceptedAt ? `Le ${jourCourt(r.acceptedAt)}.` : undefined,
    })
  }

  // 3. La session.
  const accepte = r.state === 'accepted'
  const lieu = b.addressLine ? `, au ${b.addressLine}` : ''
  const horaire = slot(b)
  etapes.push({
    cle: 'session',
    titre: b.status === 'cooking' ? 'En cuisine' : 'Votre session',
    etat: fini ? 'fait' : accepte && SESSION_A_VENIR.includes(b.status) ? 'encours' : 'avenir',
    texte:
      b.arrivedAt && !fini
        ? `Votre batch cooker est arrivé à ${hour(b.arrivedAt)}.`
        : [
            majuscule(jourCourt(b.startsAt) ?? 'Date à confirmer'),
            horaire ? `, ${horaire}` : '',
            lieu,
            '.',
          ].join(''),
  })

  // 4. Le paiement (CGV 7.3) : après la session, ou à l'acceptation si elle est proche.
  etapes.push({
    cle: 'paiement',
    titre: 'Le paiement',
    etat: reglee ? 'fait' : fini ? 'encours' : 'avenir',
    texte: r.chargedAt
      ? `Lancé le ${jourCourt(r.chargedAt)}, avec le moyen choisi.`
      : r.chargeAt
        ? `Prévu le ${quand(r.chargeAt)}, avec le moyen choisi.`
        : r.paymentMethod === 'cb'
          ? 'À la fin de la session, avec la carte enregistrée.'
          : 'Après la session, avec le moyen choisi.',
  })

  return etapes
}

const LIBELLE: Record<string, string> = {
  pending: 'Réservation',
  confirmed: 'Session confirmée',
  shopping: 'Courses',
  cooking: 'En cuisine',
  delivered: 'Session réalisée',
}

/**
 * Une réservation de l'ancien modèle (« le paiement confirme ») : le parcours
 * des statuts de l'API. Le client qui fait ses courses n'a pas d'étape « Courses ».
 */
function etapesAncienModele(b: Booking): Etape[] {
  const flux = ['pending', 'confirmed', 'shopping', 'cooking', 'delivered'].filter(
    (s) => s !== 'shopping' || !b.shoppingByClient || b.status === 'shopping',
  )
  const ici = b.status === 'completed' ? flux.length : flux.indexOf(b.status)
  return flux.map((s, i) => ({
    cle: s,
    titre: LIBELLE[s],
    etat: i < ici ? 'fait' : i === ici ? 'encours' : 'avenir',
    texte:
      s === 'pending' && i === ici && b.proposal?.state === 'awaiting'
        ? 'Votre batch cooker vous propose cette session : acceptez-la pour la confirmer. Vous la réglerez après la séance.'
        : s === 'pending' && i === ici
        ? 'C’est le paiement qui confirme la session. Le créneau est tenu 72 heures.'
        : s === 'cooking' && i === ici && b.arrivedAt
          ? `Votre batch cooker est arrivé à ${hour(b.arrivedAt)}.`
          : undefined,
  }))
}

export function etapesSession(b: Booking): Etape[] {
  return b.request ? etapesDemande(b) : etapesAncienModele(b)
}
