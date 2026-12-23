import type { ChefTask } from '@/lib/api/chef-assistant'
import { jourDeParis, jourMois, joursAvant } from '@/lib/client/jours'
import { avantQuand, heureDite, jourDit } from '@/lib/chef/moments'

/** Ce que l'accueil dit d'une tâche, et l'écran où elle se fait. */
export interface TacheDite {
  titre: string
  detail: string
  action: string
  href: string
}

const prestation = (id: string | null, voir?: string) =>
  `/espace-chef/prestations?prestation=${id}${voir ? `&voir=${voir}` : ''}`

const expire = (iso: string, maintenant: Date) => {
  const jours = joursAvant(iso, maintenant)
  if (jours < 0) return `Expirée depuis le ${jourMois(iso)}`
  if (jours === 0) return 'Expire aujourd’hui'
  return jours === 1 ? 'Expire demain' : `Expire dans ${jours} jours`
}

export function direTache(t: ChefTask, maintenant: Date): TacheDite {
  const qui = t.client ?? 'votre client'
  const enRetard = !!t.dueAt && new Date(t.dueAt) < maintenant
  const session = t.startsAt ? `session ${jourDit(t.startsAt)}` : null
  const dire = (...bouts: (string | null | false)[]) => bouts.filter(Boolean).join(' · ')

  switch (t.kind) {
    case 'accept_request':
      return {
        titre: `Répondre à la réservation de ${qui}`,
        detail: dire(session && `S${session.slice(1)}`, t.dueAt && `avant ${avantQuand(t.dueAt, maintenant)}`),
        action: 'Répondre',
        href: prestation(t.targetId),
      }
    case 'answer_reschedule':
      return {
        titre: `${qui} propose une autre date`,
        detail: dire(
          t.startsAt && `${jourDit(t.startsAt)} à ${heureDite(t.startsAt)}`,
          t.dueAt && `à répondre avant ${avantQuand(t.dueAt, maintenant)}`,
        ),
        action: 'Répondre',
        href: prestation(t.targetId),
      }
    case 'send_list':
      return {
        titre: 'Envoyer la liste de courses',
        detail: dire(qui, session, t.dueAt && `à envoyer avant ${avantQuand(t.dueAt, maintenant)}`),
        action: 'Ouvrir',
        href: prestation(t.targetId, 'courses'),
      }
    case 'answer_messages':
      return {
        titre: t.count > 1 ? `Répondre à ${t.count} messages` : `Répondre à ${qui}`,
        detail: t.count > 1 ? 'Réponses préparées, à relire' : 'Réponse préparée, à relire',
        action: 'Relire',
        href: `/espace-chef/messagerie?c=${t.targetId}`,
      }
    case 'price_quote':
      return {
        titre: `Chiffrer la demande de ${qui}`,
        detail: 'Offre préparée avec vos plats',
        action: 'Relire',
        href: `/espace-chef/offres?demande=${t.targetId}`,
      }
    case 'submit_receipts':
      return {
        titre: t.startsAt
          ? `Valider vos courses du ${jourMois(jourDeParis(t.startsAt))}`
          : 'Valider vos courses',
        detail: dire(
          'Ticket à joindre',
          t.dueAt && (enRetard ? 'délai dépassé' : t.urgent && `avant ${avantQuand(t.dueAt, maintenant)}`),
        ),
        action: 'Valider',
        href: prestation(t.targetId, 'courses'),
      }
    case 'close_session':
      return {
        titre: `Terminer la prestation de ${qui}`,
        detail: 'Votre client attend ses dates de conservation et sa facture',
        action: 'Terminer',
        href: prestation(t.targetId),
      }
    case 'renew_document':
      return {
        titre: t.label ?? 'Une pièce de votre dossier',
        detail: t.dueAt ? expire(t.dueAt, maintenant) : 'À renouveler',
        action: 'Déposer',
        href: '/espace-chef/dossier',
      }
  }
}
