import { bookingLabel, nextTransition, type Booking } from '@/lib/api/bookings'
import { jourComplet, type StatutConnu } from '@/lib/sessions/liste'
import { aAccepter, reportARepondre } from '@/lib/sessions/chef'

/* ─────────────────────────────────────────────────────────────────────────────
   Prestations.

   Depuis le 16/10, `/chef/bookings` est la vue du batch cooker — distincte de
   celle du client — et elle porte enfin ce que lui seul doit voir : sa part
   nette, la commission, l'adresse de la session, et ce que le client ne peut
   pas manger.

   Le cycle de vie est à lui :

     confirmed ──> shopping ──> cooking ──> delivered ──> completed
                                  │
                            (arrivedAt)

   `cooking` **est** le pointage d'arrivée : l'API enregistre l'heure, et
   n'accepte la transition qu'à partir de deux heures avant le début. C'est
   elle qui fait foi en cas de litige — raison pour laquelle ce bouton
   n'existait pas tant qu'il n'écrivait nulle part.

   Les outils de la prestation (liste de courses, fiches recettes) sont
   inchangés : ils vivent sur `/chef-missions/{id}/…`.
   ───────────────────────────────────────────────────────────────────────────── */

/** L'étiquette lue sur la carte : c'est elle que le menu Statut filtre. */
export const etiquette = (m: Booking) =>
  reportARepondre(m) ? 'Report à répondre' : bookingLabel(m, 'chef')

const DEUX_JOURS = 48 * 3600 * 1000

/**
 * Une étape à pointer bientôt : la prestation est en cours, ou réalisée et pas
 * clôturée, ou commence dans les 48 h. Plus tôt, il n'y a rien à faire encore.
 */
const etapeProche = (m: Booking) =>
  nextTransition(m) !== null &&
  (m.status !== 'confirmed' || new Date(m.startsAt).getTime() - Date.now() < DEUX_JOURS)

/** Ce qui attend un geste du batch cooker. */
export const aFaire = (m: Booking) => aAccepter(m) || reportARepondre(m) || etapeProche(m)

export const CATALOGUE: StatutConnu[] = [
  { label: 'À accepter', groupe: 'faire', toujours: true },
  { label: 'Report à répondre', groupe: 'faire' },
  { label: 'Carte bancaire à enregistrer', groupe: 'cours' },
  { label: 'À régler', groupe: 'cours' },
  { label: 'Confirmée', groupe: 'cours', toujours: true },
  { label: 'Courses en cours', groupe: 'cours', toujours: true },
  { label: 'En cuisine', groupe: 'cours' },
  { label: 'Réalisée', groupe: 'historique', toujours: true },
  { label: 'Terminée', groupe: 'historique', toujours: true },
  { label: 'Annulée', groupe: 'historique', toujours: true },
  { label: 'Refusée', groupe: 'historique' },
  { label: 'Sans réponse', groupe: 'historique' },
  { label: 'En litige', groupe: 'historique', toujours: true },
]

export const montant = (m: Booking) => m.amountTtc ?? m.priceCents

export const textesCherches = (m: Booking) => [
  m.client?.name,
  m.city,
  m.reference,
  etiquette(m),
  jourComplet(m.startsAt),
  ...(m.meals ?? []).map((x) => x.name),
]

/** Une annulée sans rien d'encaissé ne rapporte rien : on le dit plutôt que d'afficher un net. */
export const nonRemuneree = (m: Booking) => m.status === 'cancelled' && !(m.collectedNetCents && m.collectedNetCents > 0)

export const temps = (iso?: string | null) => (iso ? new Date(iso).getTime() : Infinity)

export const quandCourt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Paris',
      })
    : null

/** Ce qu'il reste avant une limite, en heures puis en jours. */
export function resteAvant(iso?: string | null): string | null {
  if (!iso) return null
  const h = Math.floor((new Date(iso).getTime() - Date.now()) / 3600_000)
  if (h < 0) return null
  return h < 48 ? `encore ${h} h` : `encore ${Math.floor(h / 24)} jours`
}

/** La prochaine chose à faire sur cette prestation, en une phrase ; `null` s'il n'y en a pas. */
export function prochaineEtape(m: Booking): { texte: string; urgent: boolean } | null {
  if (aAccepter(m)) {
    const limite = quandCourt(m.request?.acceptBy)
    return { texte: limite ? `À accepter avant le ${limite}` : 'À accepter', urgent: true }
  }
  if (reportARepondre(m)) return { texte: 'Accepter ou refuser le report', urgent: true }
  if (m.proposal?.state === 'awaiting') {
    const limite = quandCourt(m.proposal.acceptBy)
    return {
      texte: limite ? `Le client répond avant le ${limite}` : 'Le client doit répondre',
      urgent: false,
    }
  }
  if (m.reschedule?.status === 'pending') return { texte: 'Un report attend la réponse du client', urgent: false }
  const suite = nextTransition(m)
  if (!suite) return null
  return { texte: `Prochaine étape : ${suite.label.toLowerCase()}`, urgent: etapeProche(m) }
}
