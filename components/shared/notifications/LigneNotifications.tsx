'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { Interrupteur } from '@/components/shared/Interrupteur'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import {
  useNotificationsTelephone,
  type EtatNotifications,
  type SujetNotifications,
} from '@/lib/notifications/telephone'

const TEXTE: Partial<Record<EtatNotifications, string>> = {
  'a-installer': 'Installez d’abord l’application sur votre écran d’accueil, puis ouvrez-la.',
  bloquees: 'Elles sont bloquées : autorisez-les dans les réglages de votre appareil.',
}

type Sujet = { id: SujetNotifications; titre: string; detail: string }

const SUJETS: Record<'client' | 'chef', Sujet[]> = {
  client: [
    { id: 'messages', titre: 'Messages', detail: 'Votre batch cooker vous a écrit.' },
    { id: 'bookings', titre: 'Sessions', detail: 'Confirmée, déplacée, annulée, et rappel de la veille.' },
    { id: 'requests', titre: 'Offres et propositions', detail: 'Une offre ou une date attend votre réponse.' },
    { id: 'groceries', titre: 'Courses et plats', detail: 'Liste à vérifier, menu prêt, dates à respecter.' },
    { id: 'money', titre: 'Paiements', detail: 'Carte refusée, frais à régler, avance immédiate.' },
  ],
  chef: [
    { id: 'messages', titre: 'Messages', detail: 'Un client vous a écrit.' },
    { id: 'requests', titre: 'Demandes et réponses', detail: 'Nouvelle demande, réponse à une offre ou à une date proposée.' },
    { id: 'bookings', titre: 'Prestations', detail: 'Confirmée, déplacée, annulée, et rappel de la veille.' },
    { id: 'groceries', titre: 'Courses', detail: 'Liste renvoyée par le client, budget réservé, rappel d’achat.' },
    { id: 'money', titre: 'Argent et documents', detail: 'Versements, relevés, litiges, document à renouveler.' },
  ],
}

/** Les notifications des paramètres, dans les deux espaces : cet appareil, puis les sujets. */
export default function LigneNotifications({ espace }: { espace: 'client' | 'chef' }) {
  const { lecture, changer, choisir } = useNotificationsTelephone()
  const toast = useToast()
  const refus = (erreur: unknown) =>
    toast.error(
      'Réglage non enregistré',
      apiMessage(erreur, 'Vérifiez votre connexion, puis réessayez.'),
    )

  const possibles = lecture && lecture.etat !== 'impossibles'
  const actives = lecture?.etat === 'actives'
  // Rendu après la réponse de l'API, donc toujours dans le navigateur.
  const telephone = possibles && /Android|iPhone|iPad|iPod/.test(navigator.userAgent)

  return (
    <div className="space-y-3">
      {possibles && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-navy">
              {telephone ? 'Sur ce téléphone' : 'Sur cet ordinateur'}
              <InfoPopover label="Comment marchent les notifications ?">
                Ce bouton vaut pour cet appareil seulement ; les sujets, pour tous vos appareils.
              </InfoPopover>
            </p>
            <p className="mt-0.5 text-xs text-ink-soft">
              {TEXTE[lecture.etat] ??
                (actives ? 'Choisissez ci-dessous ce qui s’affiche.' : 'Activez-les pour choisir vos sujets.')}
            </p>
          </div>
          {!TEXTE[lecture.etat] && (
            <Interrupteur
              on={changer.isPending ? !!changer.variables : actives}
              disabled={changer.isPending}
              label="Notifications sur cet appareil"
              onChange={(oui) => changer.mutate(oui, { onError: refus })}
            />
          )}
        </div>
      )}
      {actives && (
        <ul className="divide-y divide-[rgba(31,42,55,0.06)] rounded-2xl border border-[rgba(31,42,55,0.08)] px-4 py-1">
          {SUJETS[espace].map(({ id, titre, detail }) => (
            <li key={id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-semibold text-navy">{titre}</p>
                <p className="mt-0.5 text-xs text-ink-soft">{detail}</p>
              </div>
              <Interrupteur
                on={!lecture.coupes.includes(id)}
                label={titre}
                onChange={(oui) => choisir.mutate({ sujet: id, oui }, { onError: refus })}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-ink-soft">
        {possibles
          ? 'Les e-mails de service partent toujours, quel que soit votre choix ici.'
          : 'Les e-mails de service accompagnent chaque étape : ils partent toujours.'}
      </p>
    </div>
  )
}
