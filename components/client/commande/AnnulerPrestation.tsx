'use client'

import { useState } from 'react'
import { CalendarClock } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import { ANCRE_REPORT } from '@/components/shared/report/ProposerReport'
import { apiMessage } from '@/lib/api/messages'
import { track } from '@/lib/analytics'
import {
  euros,
  longDate,
  useCancelMyBooking,
  useCancellationTerms,
  type Booking,
} from '@/lib/api/bookings'
import { MontantFrais } from './MontantFrais'

/* ─────────────────────────────────────────────────────────────────────────────
   Annuler une prestation (CGV art. 16, maquettes 1 et 5, MajorD 16-17/12).

   À moins de 48 h, le client voit le montant exact (HT, taux, TTC de l'API) et
   la carte débitée avant de confirmer ; l'API refuse une annulation dont le
   montant n'a pas été vu (`CANCELLATION_FEE_NOT_ACKNOWLEDGED`). Un motif grave
   suspend le débit 5 jours, le temps du justificatif (art. 16.5). Avant tout,
   tant qu'un report reste possible, on propose de reporter plutôt qu'annuler.
   ───────────────────────────────────────────────────────────────────────────── */

const pourcent = (bps: number) => `${bps / 100} %`

export function AnnulerPrestation({
  booking: b,
  open,
  onClose,
}: {
  booking: Booking
  open: boolean
  onClose: () => void
}) {
  const toast = useToast()
  const annuler = useCancelMyBooking()
  const confirmee = b.status === 'confirmed'
  const termes = useCancellationTerms(b.id, open && confirmee)
  const [grave, setGrave] = useState(false)
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const nom = b.chef?.displayName ?? 'votre batch cooker'

  const t = termes.data
  const frais = confirmee && t?.charge ? t : null
  const carte = t?.card?.last4 ? `${t.card.brand ?? 'carte'} •••• ${t.card.last4}` : null
  const fenetre = b.rescheduleWindow
  const permis = b.rescheduleAllowance
  const reportPossible =
    !!fenetre &&
    !!permis &&
    !b.reschedule &&
    (fenetre.kind === 'late' ? permis.late : permis.client)
  const [finAttente] = useState(() => new Date(Date.now() + 5 * 86_400_000))

  const fermer = () => {
    setGrave(false)
    setMotif('')
    setErreur(null)
    onClose()
  }

  const confirmer = () => {
    if (confirmee && termes.isPending) return
    if (frais && grave && motif.trim().length < 5) {
      setErreur('Décrivez votre motif en quelques mots (5 caractères au moins).')
      return
    }
    setErreur(null)
    annuler.mutate(
      {
        id: b.id,
        acknowledgedCancellationCents: frais ? frais.amountTtcCents : undefined,
        seriousReason: frais && grave ? motif.trim() : undefined,
      },
      {
        onSuccess: () => {
          track('booking_cancelled', {
            fee: !!frais,
            share_bps: frais?.shareBps ?? 0,
            serious_reason: !!(frais && grave),
          })
          fermer()
          toast.success(
            'Prestation annulée',
            frais && grave
              ? 'Envoyez votre justificatif à l’équipe sous 5 jours.'
              : 'Votre batch cooker est prévenu.',
          )
        },
        onError: (e) => setErreur(apiMessage(e)),
      },
    )
  }

  const libelle = !frais
    ? 'Annuler la prestation'
    : grave
      ? 'Annuler sans payer pour l’instant'
      : `Annuler et payer ${euros(frais.amountTtcCents)}`

  return (
    <ConfirmDialog
      open={open}
      onClose={fermer}
      onConfirm={confirmer}
      pending={annuler.isPending}
      error={erreur}
      tone="danger"
      title="Annuler cette prestation ?"
      lead={`Le créneau du ${longDate(b.startsAt)} est libéré, et ${nom} est prévenu.`}
      detail={
        b.status === 'pending' ? 'Rien n’a été réglé : il n’y a rien à rembourser.' : undefined
      }
      confirmLabel={libelle}
      cancelLabel="Garder la prestation"
    >
      {reportPossible && (
        <div className="mt-4 rounded-2xl border border-mint-ink/20 bg-mint/60 p-3.5">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-navy">
            <CalendarClock className="h-4 w-4 text-mint-ink" aria-hidden />
            Un imprévu ? Reportez plutôt qu’annuler
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-mid">
            Proposez une autre date à {nom} : s’il accepte, la prestation est déplacée et rien n’est
            dû.
            {fenetre!.kind === 'late' && ' Vous pouvez la déplacer jusqu’à 2 h avant le début.'}
          </p>
          <button
            type="button"
            onClick={() => {
              track('reschedule_instead_of_cancel', { kind: fenetre!.kind })
              fermer()
              document.getElementById(ANCRE_REPORT)?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="mt-2 text-[13px] font-semibold text-navy underline underline-offset-2"
          >
            Proposer une autre date
          </button>
        </div>
      )}

      {confirmee && termes.isPending && <Skeleton className="mt-4 h-28 rounded-2xl" />}
      {confirmee && termes.isError && (
        <p className="mt-4 text-[13px] text-[var(--bad-ink)]">
          Le montant des frais n’a pas pu être lu. Réessayez dans un instant.
        </p>
      )}

      {frais && !grave && (
        <div className="mt-4 rounded-2xl border border-amber/45 bg-amber-soft/70 p-3.5">
          <p className="flex items-center justify-between gap-2 text-sm font-bold text-navy">
            Frais d’annulation : {pourcent(frais.shareBps)} du prix
            <InfoPopover label="Pourquoi des frais ?">
              À plus de 48 h du début, l’annulation est gratuite. Entre 48 h et 24 h, 50 % du prix
              de la prestation ; à moins de 24 h, 100 %. Ces frais dédommagent votre batch cooker du
              créneau gardé pour vous (article 16 des CGV).
            </InfoPopover>
          </p>
          <MontantFrais
            htCents={frais.amountHtCents}
            vatCents={frais.amountVatCents}
            ttcCents={frais.amountTtcCents}
            vatRateBps={frais.vatRateBps}
          />
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink-mid">
            {carte ? `Débités aujourd’hui sur votre ${carte}.` : 'À régler ensuite par carte.'} Ils
            n’ouvrent pas droit au crédit d’impôt. Les courses déjà faites restent dues et vous sont
            remises.
          </p>
        </div>
      )}

      {frais && (
        <label className="mt-3 flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-mid">
          <input
            type="checkbox"
            checked={grave}
            onChange={(e) => setGrave(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-navy"
          />
          <span>
            <span className="font-semibold text-navy">J’ai un motif grave</span>{' '}
            <InfoPopover label="Qu’est-ce qu’un motif grave ?">
              Hospitalisation, décès d’un proche, empêchement sérieux : rien n’est débité pendant 5
              jours, le temps d’envoyer un justificatif.
            </InfoPopover>
          </span>
        </label>
      )}

      {frais && grave && (
        <div className="mt-2">
          <p className="rounded-xl bg-cream-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-mid">
            Les frais sont levés si l’équipe reçoit un justificatif sous 5 jours (article 16.5 des
            CGV). Sans justificatif, {euros(frais.amountTtcCents)} TTC (HT{' '}
            {euros(frais.amountHtCents)}
            {frais.vatRateBps != null &&
              `, TVA à ${pourcent(frais.vatRateBps)} ${euros(frais.amountVatCents)}`}
            ) sont débités{carte ? ` sur votre ${carte}` : ''} le{' '}
            {finAttente.toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'long',
              timeZone: 'Europe/Paris',
            })}
            .
          </p>
          <label className="mt-3 block text-[13px] font-semibold text-navy">
            Votre motif (obligatoire)
            <textarea
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              maxLength={500}
              rows={2}
              className="input-base mt-1.5"
            />
          </label>
          <p className="mt-1.5 text-[12px] text-ink-soft">
            Envoyez ensuite le justificatif à l’équipe depuis la messagerie.
          </p>
        </div>
      )}
    </ConfirmDialog>
  )
}
