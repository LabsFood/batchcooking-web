'use client'

import { CalendarClock, Check, CreditCard, EyeOff, PlayCircle } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import {
  usePauseActivity,
  useResumeActivity,
  type ChefSubscription,
} from '@/lib/api/chef-subscription'
import { apiMessage } from '@/lib/api/messages'
import { Effet, Effets, Passage, Passages } from './Lignes'
import { euros, palierDe } from './format'

/** « Mettre votre activité en pause ? » : la vitrine se masque, plus rien n'est prélevé. */
export function PauseDialog({
  sub,
  open,
  onClose,
  onDone,
}: {
  sub: ChefSubscription
  open: boolean
  onClose: () => void
  onDone?: () => void
}) {
  const toast = useToast()
  const pause = usePauseActivity()
  const pilote = palierDe(sub, 'tier_1')
  const n = sub.confirmedBookings
  const mois = sub.subscription?.commitmentMonthsLeft ?? 0

  return (
    <ConfirmDialog
      open={open}
      onClose={() => {
        pause.reset()
        onClose()
      }}
      onConfirm={() =>
        pause.mutate(undefined, {
          onSuccess: () => {
            toast.success('Activité en pause', 'Vous la reprenez quand vous voulez.')
            onClose()
            onDone?.()
          },
        })
      }
      pending={pause.isPending}
      error={pause.isError ? apiMessage(pause.error) : null}
      title="Mettre votre activité en pause ?"
      confirmLabel="Mettre en pause"
    >
      <Passages>
        {pilote && sub.tier !== 'tier_1' && (
          <Passage label="Palier" avant={sub.tierLabel} apres={pilote.tierLabel} />
        )}
        {sub.subscription && (
          <Passage
            label="Abonnement TTC / mois"
            avant={euros(sub.subscription.priceTtcCents)}
            apres={euros(0)}
          />
        )}
      </Passages>
      <Effets>
        <Effet Icon={EyeOff}>
          Votre vitrine est masquée dès maintenant. Aucune nouvelle réservation.
        </Effet>
        {n > 0 && (
          <Effet Icon={Check}>
            {n === 1
              ? 'Votre prestation confirmée reste à faire.'
              : `Vos ${n} prestations confirmées restent à faire.`}
          </Effet>
        )}
        {mois > 0 && (
          <Effet Icon={CalendarClock}>
            Votre engagement est suspendu aussi : il vous restera {mois} mois à votre reprise.
          </Effet>
        )}
      </Effets>
    </ConfirmDialog>
  )
}

/** « Reprendre votre activité ? » : le palier, l'abonnement et la vitrine d'avant la pause. */
export function RepriseDialog({
  sub,
  open,
  onClose,
}: {
  sub: ChefSubscription
  open: boolean
  onClose: () => void
}) {
  const toast = useToast()
  const reprise = useResumeActivity()
  const r = sub.resume
  if (!r) return null
  const du = r.dueTodayTtcCents

  return (
    <ConfirmDialog
      open={open}
      onClose={() => {
        reprise.reset()
        onClose()
      }}
      onConfirm={() =>
        reprise.mutate(undefined, {
          onSuccess: ({ checkoutUrl }) => {
            if (checkoutUrl) {
              window.location.href = checkoutUrl
              return
            }
            toast.success('Votre activité a repris')
            onClose()
          },
        })
      }
      pending={reprise.isPending}
      error={reprise.isError ? apiMessage(reprise.error) : null}
      title="Reprendre votre activité ?"
      confirmLabel="Reprendre"
      cancelLabel="Rester en pause"
    >
      <Passages>
        {r.tier !== 'tier_1' && (
          <Passage label="Palier" avant={sub.tierLabel} apres={r.tierLabel} />
        )}
        {r.priceTtcCents > 0 && (
          <Passage label="Abonnement TTC / mois" avant={euros(0)} apres={euros(r.priceTtcCents)} />
        )}
      </Passages>
      <Effets>
        <Effet Icon={PlayCircle}>
          {r.online
            ? 'Votre vitrine revient en ligne tout de suite.'
            : 'Votre vitrine reste hors ligne, comme avant la pause.'}
        </Effet>
        {r.commitmentMonthsLeft > 0 && (
          <Effet Icon={CalendarClock}>
            Votre engagement reprend pour{' '}
            {r.commitmentMonthsLeft === 1
              ? 'le mois restant'
              : `les ${r.commitmentMonthsLeft} mois restants`}
            .
          </Effet>
        )}
        {du > 0 && (
          <Effet Icon={CreditCard}>
            {euros(du)} TTC prélevés aujourd’hui
            {sub.cardLast4 ? ` sur la carte •••• ${sub.cardLast4}` : ', par carte'}.
          </Effet>
        )}
      </Effets>
    </ConfirmDialog>
  )
}
