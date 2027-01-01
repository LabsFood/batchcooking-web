'use client'

import { useState } from 'react'
import { CalendarClock, Loader2 } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { track } from '@/lib/analytics'
import {
  RESCHEDULE_REASON_LABEL,
  hour,
  longDate,
  reasonLabel,
  useAnswerReschedule,
  useProposeReschedule,
  type Booking,
  type RescheduleReason,
} from '@/lib/api/bookings'
import { ChoixJourHeure } from './ChoixJourHeure'
import { aParis } from '@/lib/time'

/* ─────────────────────────────────────────────────────────────────────────────
   Proposer une autre date (MajorD 17/12, maquettes 4 et 6) : le même encart
   pour le client et pour le batch cooker. Trois états : proposer, en attente
   de l'autre, déjà utilisé. À moins de 48 h, c'est le report tardif (un seul
   par prestation, 12 h pour répondre).

   L'API donne la fenêtre (`rescheduleWindow`) et ce qui reste permis
   (`rescheduleAllowance`) : l'écran ne recalcule aucune règle.
   ───────────────────────────────────────────────────────────────────────────── */

export const ANCRE_REPORT = 'proposer-report'

const RAISONS = Object.keys(RESCHEDULE_REASON_LABEL) as RescheduleReason[]

export function ProposerReport({
  booking: b,
  side,
  autre,
}: {
  booking: Booking
  side: 'client' | 'chef'
  /** Le prénom de l'autre partie : « Camille », « le client ». */
  autre: string
}) {
  const toast = useToast()
  const proposer = useProposeReschedule(side)
  const repondre = useAnswerReschedule(side)
  const [jour, setJour] = useState<Date | null>(null)
  const [debut, setDebut] = useState<Date | null>(null)
  const [raison, setRaison] = useState<RescheduleReason | ''>('')
  const [precision, setPrecision] = useState('')

  const fenetre = b.rescheduleWindow
  const permis = b.rescheduleAllowance
  const enCours = b.reschedule?.status === 'pending' ? b.reschedule : null
  const dureeMin = Math.max(
    30,
    Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60_000),
  )

  // Une proposition de l'autre partie se répond dans son bandeau, en haut de la fiche.
  if (enCours && enCours.proposedBy !== side) return null
  if (!enCours && (!fenetre || !permis)) return null

  const tardif = (enCours?.kind ?? fenetre?.kind) === 'late'
  const titre = (
    <h3 className="flex items-center gap-2 font-display text-[17px] font-bold text-navy">
      <CalendarClock className="h-4 w-4 text-amber-ink" aria-hidden />
      {side === 'chef' ? 'Déplacer la session' : 'Proposer une autre date'}
    </h3>
  )

  if (enCours) {
    const motif = reasonLabel(enCours)
    return (
      <section id={ANCRE_REPORT} className="card-shell rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {titre}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-ink">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden />
            En attente de {autre}
          </span>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
          Vous avez proposé le{' '}
          <strong className="font-semibold text-navy">
            {longDate(enCours.to)} à {hour(enCours.to)}
          </strong>
          {motif ? ` (${motif.toLowerCase()})` : ''}.
          {enCours.expiresAt &&
            ` ${autre} a jusqu’au ${longDate(enCours.expiresAt)} à ${hour(enCours.expiresAt)} pour répondre.`}
        </p>
        <button
          type="button"
          onClick={() =>
            repondre.mutate(
              { id: b.id, decision: 'withdrawn' },
              {
                onSuccess: () => toast.info('Proposition retirée'),
                onError: (e) => toast.error('Le retrait a échoué', apiMessage(e)),
              },
            )
          }
          disabled={repondre.isPending}
          className="btn btn-outline mt-3 w-full justify-center text-xs"
        >
          Retirer ma proposition
        </button>
      </section>
    )
  }

  const epuise = tardif ? !permis!.late : !permis![side]
  if (epuise) {
    return (
      <section id={ANCRE_REPORT} className="card-shell rounded-2xl p-5">
        {titre}
        <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
          {tardif
            ? 'Le report de dernière minute a déjà été utilisé pour cette prestation.'
            : 'Vous avez déjà déplacé cette prestation une fois.'}{' '}
          Pour une autre date, écrivez à {autre} ou à l’équipe Lab’s Food.
        </p>
      </section>
    )
  }

  const pret = !!debut && !!raison && (raison !== 'other' || precision.trim().length >= 3)
  const envoyer = () => {
    if (!debut || !raison) return
    proposer.mutate(
      {
        id: b.id,
        startsAt: debut.toISOString(),
        reason: raison,
        reasonNote: precision.trim() || undefined,
      },
      {
        onSuccess: () => {
          track('reschedule_proposed', {
            side,
            kind: fenetre!.kind,
            reason: raison,
          })
          setJour(null)
          setDebut(null)
          setRaison('')
          setPrecision('')
          toast.success(
            'Proposition envoyée',
            tardif ? `${autre} a 12 h pour répondre.` : `${autre} a 48 h pour répondre.`,
          )
        },
        onError: (e) => toast.error('La proposition a été refusée', apiMessage(e)),
      },
    )
  }

  return (
    <section id={ANCRE_REPORT} className="card-shell rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          {titre}
          <InfoPopover label="Comment fonctionne un report ?">
            {tardif
              ? `À moins de 48 h, un seul report est possible pour cette prestation, jusqu’à 2 h avant le début. ${autre} a 12 h pour répondre ; s’il refuse, la séance reste à sa date.`
              : `${autre} doit accepter la nouvelle date et a 48 h pour répondre ; sans réponse, la prestation garde sa date. Chacun peut déplacer la prestation une fois, jusqu’à 30 jours après la date prévue, sans frais.`}
          </InfoPopover>
        </span>
        {tardif && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bad-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--bad-ink)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--bad-ink)]" aria-hidden />
            Moins de 48 h
          </span>
        )}
      </div>

      <ChoixJourHeure
        side={side}
        bookingId={b.id}
        dureeMin={dureeMin}
        fenetre={fenetre!}
        jour={jour}
        onJour={setJour}
        debut={debut}
        onDebut={setDebut}
        autre={autre}
      />

      <label className="mt-4 block text-[13px] font-semibold text-navy">
        Pourquoi ?
        <select
          value={raison}
          onChange={(e) => setRaison(e.target.value as RescheduleReason)}
          className="input-base mt-1.5"
        >
          <option value="" disabled>
            Choisissez un motif
          </option>
          {RAISONS.map((r) => (
            <option key={r} value={r}>
              {r === 'other' ? 'Autre (précisez)' : RESCHEDULE_REASON_LABEL[r]}
            </option>
          ))}
        </select>
      </label>
      {raison === 'other' && (
        <label className="mt-3 block text-[13px] font-semibold text-navy">
          Précisez
          <input
            value={precision}
            onChange={(e) => setPrecision(e.target.value)}
            maxLength={300}
            className="input-base mt-1.5"
          />
        </label>
      )}

      <button
        type="button"
        onClick={envoyer}
        disabled={!pret || proposer.isPending}
        className="btn btn-amber mt-4 w-full justify-center disabled:opacity-55"
      >
        {proposer.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {debut
          ? `Proposer le ${longDate(debut.toISOString())}, ${aParis(debut).getHours()} h`
          : 'Choisissez un jour et une heure'}
      </button>
      <p className="mt-3 rounded-xl bg-cream-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">
        {tardif
          ? 'Les plats et le prix ne changent pas. Si les courses sont déjà faites, la nouvelle date doit tomber dans les 3 jours.'
          : 'Le prix, les plats et le paiement après la séance ne changent pas.'}
      </p>
    </section>
  )
}
