'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { Interrupteur } from '@/components/shared/Interrupteur'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { useNotificationsTelephone, type EtatNotifications } from '@/lib/notifications/telephone'

const TEXTE: Partial<Record<EtatNotifications, string>> = {
  'a-installer': 'Installez d’abord l’application sur votre écran d’accueil, puis ouvrez-la.',
  bloquees: 'Elles sont bloquées : autorisez-les dans les réglages de votre appareil.',
}

/** La ligne « Sur ce téléphone » des paramètres, dans les deux espaces. */
export default function LigneNotifications({ mot }: { mot: 'session' | 'prestation' }) {
  const { lecture, changer } = useNotificationsTelephone()
  const toast = useToast()

  if (!lecture || lecture.etat === 'impossibles') return null

  // Rendu après la réponse de l'API, donc toujours dans le navigateur.
  const telephone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent)

  return (
    <div className="flex items-center justify-between gap-3 border-b border-[rgba(31,42,55,0.06)] py-2.5 last:border-0">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-navy">
          {telephone ? 'Sur ce téléphone' : 'Sur cet ordinateur'}
          <InfoPopover label="Comment marchent les notifications ?">
            Le réglage vaut pour cet appareil seulement, et s’arrête quand vous vous déconnectez.
          </InfoPopover>
        </p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {TEXTE[lecture.etat] ?? `Nouveau message, ${mot} confirmée, rappel de la veille.`}
        </p>
      </div>
      {!TEXTE[lecture.etat] && (
        <Interrupteur
          on={changer.isPending ? !!changer.variables : lecture.etat === 'actives'}
          disabled={changer.isPending}
          label="Notifications sur cet appareil"
          onChange={(oui) =>
            changer.mutate(oui, {
              onError: (erreur) =>
                toast.error(
                  'Réglage non enregistré',
                  apiMessage(erreur, 'Vérifiez votre connexion, puis réessayez.'),
                ),
            })
          }
        />
      )}
    </div>
  )
}
