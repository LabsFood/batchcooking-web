import { Check, CreditCard, X, type LucideIcon } from 'lucide-react'
import { annuleeAvantReponse, bookingLabel, type Booking } from '@/lib/api/bookings'
import { cn } from '@/lib/utils'

type Ton = 'ok' | 'attente' | 'stop'

/**
 * Le titre de la page de commande (piste B, MajorD, 06/12) : une phrase courte
 * qui dit où en est la session, « C’est envoyé ! » juste après la demande.
 * Le détail suit dans le ticket et dans « Et maintenant ? ».
 */
export function EnTeteCommande({ booking: b }: { booking: Booking }) {
  const { titre, texte, ton } = entete(b)
  const Icon: LucideIcon = ton === 'stop' ? X : ton === 'attente' ? CreditCard : Check
  return (
    <div className="flex items-start gap-3.5 sm:items-center">
      <span
        aria-hidden
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          ton === 'ok' && 'bg-mint text-mint-ink',
          ton === 'attente' && 'bg-[#FEF6E9] text-amber-prix',
          ton === 'stop' && 'bg-[var(--bad-soft)] text-[var(--bad-ink)]',
        )}
      >
        <Icon className="h-[22px] w-[22px]" strokeWidth={ton === 'attente' ? 2 : 2.6} />
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-bold leading-tight text-navy lg:text-[28px]">
          {titre}
        </h2>
        {texte && <p className="mt-0.5 text-sm leading-relaxed text-ink-mid">{texte}</p>}
      </div>
    </div>
  )
}

function entete(b: Booking): { titre: string; texte?: string; ton: Ton } {
  const chef = b.chef?.displayName ?? 'votre batch cooker'
  const etat = b.request?.state

  if (b.status === 'cancelled') {
    if (b.request?.neverSent)
      return {
        titre: 'Demande non envoyée',
        texte: 'Votre carte n’a pas été enregistrée. Rien n’a été prélevé.',
        ton: 'stop',
      }
    if (annuleeAvantReponse(b))
      return { titre: 'Demande annulée', texte: 'Rien n’a été prélevé.', ton: 'stop' }
    if (etat === 'refused')
      return { titre: 'Demande refusée', texte: 'Rien n’a été prélevé.', ton: 'stop' }
    if (etat === 'expired')
      return { titre: 'Demande sans réponse', texte: 'Rien n’a été prélevé.', ton: 'stop' }
    return { titre: 'Session annulée', ton: 'stop' }
  }
  if (b.status === 'disputed') return { titre: 'Session en litige', ton: 'stop' }
  if (etat === 'refused')
    return { titre: 'Demande refusée', texte: 'Rien n’a été prélevé.', ton: 'stop' }
  if (etat === 'expired')
    return { titre: 'Demande sans réponse', texte: 'Rien n’a été prélevé.', ton: 'stop' }
  const refus = b.request?.cardFailure
  if (etat === 'awaiting_card' && refus)
    return {
      titre:
        refus.reason === 'authentication'
          ? 'Votre banque n’a pas validé la carte'
          : 'Votre banque a refusé la carte',
      texte: `${capitale(chef)} n’a pas encore reçu votre demande. Rien n’a été prélevé.`,
      ton: 'attente',
    }
  if (etat === 'awaiting_card')
    return {
      titre: 'Encore une étape',
      texte: `Enregistrez votre carte pour envoyer la demande à ${chef}.`,
      ton: 'attente',
    }
  if (etat === 'awaiting_chef')
    return {
      titre: 'C’est envoyé !',
      texte: `Votre demande est chez ${chef}. Rien n’est prélevé tant qu’elle n’est pas acceptée.`,
      ton: 'ok',
    }
  if (b.status === 'completed') return { titre: 'Session terminée', texte: 'Merci !', ton: 'ok' }
  if (b.status === 'delivered') return { titre: 'Session réalisée', ton: 'ok' }
  if (b.proposal?.state === 'awaiting' && b.status === 'pending')
    return {
      titre: 'Proposition à accepter',
      texte: `${capitale(chef)} vous propose cette session : rien n’est dû avant votre accord.`,
      ton: 'attente',
    }
  if (b.status === 'pending' && !b.request)
    return {
      titre: 'Session à régler',
      texte: 'C’est le paiement qui la confirme.',
      ton: 'attente',
    }
  if (etat === 'accepted')
    return {
      titre: 'Session confirmée',
      texte: `${capitale(chef)} a accepté votre demande.`,
      ton: 'ok',
    }
  if (b.status === 'cooking') return { titre: 'En cuisine', ton: 'ok' }
  if (b.status === 'shopping') return { titre: 'Courses en cours', ton: 'ok' }
  if (b.status === 'confirmed') return { titre: 'Session confirmée', ton: 'ok' }
  return { titre: bookingLabel(b), ton: 'ok' }
}

const capitale = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
