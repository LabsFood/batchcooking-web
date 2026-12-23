'use client'

import { useState } from 'react'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import {
  bookingStatusText,
  hour,
  nextTransition,
  sessionStepsClosed,
  useAdvanceBooking,
  type Booking,
} from '@/lib/api/bookings'
import { issueOpen } from '@/lib/api/signalements'
import { NOMBRE_ETAPES, rangEtape } from './deroule'
import { SignalementDialog, SignalementEnvoye } from './Signalement'

/* ─────────────────────────────────────────────────────────────────────────────
   La colonne de droite de la prestation : l’étape suivante, un seul geste à la
   fois (« Étape 3 sur 5 »), et « Signaler un problème » juste dessous (06/12).
   Une fois la date passée, plus de bouton d’étape : le signalement reste seul.
   Un signalement en attente remplace l’un et l’autre.
   ───────────────────────────────────────────────────────────────────────────── */

const prenom = (nom?: string | null) => nom?.trim().split(/\s+/)[0] ?? null

function titreEtape(b: Booking, statut: string) {
  switch (statut) {
    case 'shopping':
      return 'Les courses'
    case 'cooking': {
      const qui = prenom(b.client?.name)
      return qui ? `Votre arrivée chez ${qui}` : 'Votre arrivée'
    }
    case 'delivered':
      return 'La session'
    default:
      return 'La clôture'
  }
}

type Etape = NonNullable<ReturnType<typeof nextTransition>>

export function EtapeSuivante({ booking: m }: { booking: Booking }) {
  const [aAvancer, setAAvancer] = useState<Etape | null>(null)
  const [signaler, setSignaler] = useState(false)

  const suite = nextTransition(m)
  const datePassee = !suite && sessionStepsClosed(m)
  const signalable = m.status !== 'cancelled' && m.status !== 'pending'

  if (issueOpen(m.issue)) return <SignalementEnvoye issue={m.issue} />

  const lienSignaler = signalable && (
    <button
      type="button"
      onClick={() => setSignaler(true)}
      className="mt-3 w-full text-center text-[13px] font-medium text-ink-mid underline underline-offset-2 hover:text-navy"
    >
      Signaler un problème
    </button>
  )

  return (
    <>
      {datePassee && (
        <Card>
          <p className="text-sm font-semibold text-navy">La date est passée</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
            Les étapes de cette prestation ne se pointent plus. Dites à Lab’s Food ce qui
            s’est passé : l’équipe s’en occupe.
          </p>
          <button
            type="button"
            onClick={() => setSignaler(true)}
            className="btn btn-primary mt-3 w-full justify-center text-sm"
          >
            Signaler un problème
          </button>
        </Card>
      )}

      {suite && (
        <Card>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-amber-ink">
            Étape {rangEtape(suite.status)} sur {NOMBRE_ETAPES}
          </p>
          <p className="mt-2 font-display text-lg font-bold leading-snug text-navy">
            {titreEtape(m, suite.status)}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">{suite.hint}</p>
          <button
            type="button"
            onClick={() => setAAvancer(suite)}
            className="btn btn-primary mt-3 w-full justify-center text-sm"
          >
            {suite.label}
          </button>
          {lienSignaler}
        </Card>
      )}

      <SignalementDialog booking={m} open={signaler} onClose={() => setSignaler(false)} />

      <EtapeDialog booking={m} etape={aAvancer} onClose={() => setAAvancer(null)} />
    </>
  )
}

/** La confirmation d'une étape : l'arrivée pointée ne se corrige plus. */
export function EtapeDialog({
  booking: m,
  etape,
  onClose,
}: {
  booking: Booking
  etape: Etape | null
  onClose: () => void
}) {
  const toast = useToast()
  const avancer = useAdvanceBooking()
  return (
    <ConfirmDialog
      open={etape !== null}
      onClose={onClose}
      onConfirm={() =>
        etape &&
        avancer.mutate(
          { id: m.id, status: etape.status },
          {
            onSuccess: (b) => {
              onClose()
              toast.success(
                etape.status === 'cooking'
                  ? `Arrivée pointée à ${hour(b.arrivedAt) ?? 'maintenant'}`
                  : `Prestation passée en « ${bookingStatusText(b.status).toLowerCase()} »`,
              )
            },
            onError: (e) => toast.error('La prestation n’a pas avancé', apiMessage(e)),
          },
        )
      }
      pending={avancer.isPending}
      title={etape ? `${etape.label} ?` : ''}
      lead={
        etape?.status === 'cooking'
          ? 'L’heure est enregistrée et fait foi en cas de litige. Elle n’est pas modifiable ensuite.'
          : (etape?.hint ?? '')
      }
      detail={
        etape?.status === 'cooking'
          ? 'Possible à partir de deux heures avant le début de la session.'
          : undefined
      }
      confirmLabel={etape?.label ?? 'Continuer'}
    />
  )
}
