'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Info } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { longDate, type Booking } from '@/lib/api/bookings'
import {
  DETAILS_MAX,
  DETAILS_MIN,
  ISSUE_REASONS,
  useReportIssue,
  type BookingIssue,
  type IssueReason,
} from '@/lib/api/signalements'
import { quandCourt } from './outils'

/* ─────────────────────────────────────────────────────────────────────────────
   Signaler un problème (06/12, N° 2a).

   Un motif obligatoire parmi cinq, une précision (obligatoire pour « Autre ») :
   le message part dans la conversation du batch cooker avec Lab’s Food, et
   l’équipe tranche depuis la console. Tant qu’elle n’a pas répondu, la carte
   « Signalement envoyé » remplace le bouton.
   ───────────────────────────────────────────────────────────────────────────── */

export function SignalementDialog({
  booking,
  open,
  onClose,
}: {
  booking: Booking
  open: boolean
  onClose: () => void
}) {
  const toast = useToast()
  const envoyer = useReportIssue()
  const [motif, setMotif] = useState<IssueReason | null>(null)
  const [precision, setPrecision] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  const fermer = () => {
    setMotif(null)
    setPrecision('')
    setErreur(null)
    envoyer.reset()
    onClose()
  }

  const valider = () => {
    const texte = precision.trim()
    if (!motif) return setErreur('Choisissez ce qui s’est passé.')
    if (motif === 'other' && texte.length < DETAILS_MIN)
      return setErreur('Pour « Autre », précisez ce qui s’est passé en quelques mots.')
    if (texte && texte.length < DETAILS_MIN)
      return setErreur(`La précision fait au moins ${DETAILS_MIN} caractères, ou restez vide.`)
    setErreur(null)
    envoyer.mutate(
      { id: booking.id, reason: motif, details: texte || undefined },
      {
        onSuccess: () => {
          toast.success('Signalement envoyé', 'Lab’s Food vous répond dans la messagerie.')
          fermer()
        },
        onError: (e) => setErreur(apiMessage(e)),
      },
    )
  }

  const jour = longDate(booking.startsAt)
  const quiEtQuand = [
    booking.reference ? `Prestation ${booking.reference}` : 'Prestation',
    jour ? `du ${jour}` : null,
    booking.client?.name ? `chez ${booking.client.name}` : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <ConfirmDialog
      open={open}
      onClose={fermer}
      onConfirm={valider}
      pending={envoyer.isPending}
      error={erreur}
      title="Signaler un problème"
      lead={quiEtQuand.endsWith('.') ? quiEtQuand : `${quiEtQuand}.`}
      confirmLabel="Envoyer le signalement"
    >
      <fieldset className="mt-5">
        <legend className="text-[13px] font-semibold text-navy">
          Que s’est-il passé ? <span className="text-red-700">*</span>
        </legend>
        <div className="mt-2.5 space-y-2">
          {ISSUE_REASONS.map((r) => {
            const choisi = motif === r.value
            return (
              <label
                key={r.value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                  choisi
                    ? 'border-amber/60 bg-amber-soft/60 text-ink'
                    : 'border-[rgba(31,42,55,0.10)] bg-white text-ink hover:border-[rgba(31,42,55,0.22)]'
                }`}
              >
                <input
                  type="radio"
                  name="motif"
                  value={r.value}
                  checked={choisi}
                  onChange={() => {
                    setMotif(r.value)
                    setErreur(null)
                  }}
                  className="h-4 w-4 shrink-0 accent-amber"
                />
                <span className="font-medium">{r.label}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <label htmlFor="signalement-precision" className="mt-4 block text-[13px] font-semibold text-navy">
        Précision{' '}
        <span className="font-normal text-ink-soft">
          {motif === 'other' ? '(obligatoire)' : '(facultative, obligatoire pour « Autre »)'}
        </span>
      </label>
      <textarea
        id="signalement-precision"
        value={precision}
        onChange={(e) => setPrecision(e.target.value.slice(0, DETAILS_MAX))}
        rows={3}
        maxLength={DETAILS_MAX}
        placeholder={
          ISSUE_REASONS.find((r) => r.value === motif)?.hint ?? 'Ce qui s’est passé, en quelques mots.'
        }
        className="mt-1.5 w-full resize-y rounded-xl border border-[rgba(31,42,55,0.18)] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-ink placeholder:text-ink-soft focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/30"
      />
      <p className="mt-1 text-right text-[11px] tabular-nums text-ink-soft">
        {precision.length} / {DETAILS_MAX}
      </p>

      <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-ink-mid">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
        Votre message arrive chez l’équipe Lab’s Food, dans votre messagerie. Elle décide
        de la suite et vous répond là.
      </p>
    </ConfirmDialog>
  )
}

/** La carte qui remplace le bouton tant que l’équipe n’a pas traité le signalement. */
export function SignalementEnvoye({ issue }: { issue: BookingIssue }) {
  return (
    <Card>
      <p className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[12px] font-semibold text-mint-ink">
        <Check className="h-3.5 w-3.5" aria-hidden /> Signalement envoyé
      </p>
      <p className="mt-2 font-display text-base font-bold text-navy">{issue.reasonLabel}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
        Envoyé le {quandCourt(issue.reportedAt)}. Lab’s Food vous répond dans la messagerie.
      </p>
      <Link
        href="/espace-chef/messagerie"
        className="mt-2.5 inline-block text-[13px] font-semibold text-amber-ink underline underline-offset-2 hover:text-navy"
      >
        Ouvrir la messagerie
      </Link>
    </Card>
  )
}
