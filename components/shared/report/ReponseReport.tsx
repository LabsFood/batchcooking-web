'use client'

import { CalendarClock } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { track } from '@/lib/analytics'
import { hour, longDate, reasonLabel, useAnswerReschedule, type Booking } from '@/lib/api/bookings'

/* ─────────────────────────────────────────────────────────────────────────────
   Répondre à un report proposé par l'autre partie (MajorD 17/12, maquette 6) :
   en haut de la fiche, avec le motif, ce qui change et ce qui ne change pas.
   Un report tardif (moins de 48 h) se dit plus fort : 12 h pour répondre.
   ───────────────────────────────────────────────────────────────────────────── */

export function ReponseReport({
  booking: b,
  side,
  autre,
}: {
  booking: Booking
  side: 'client' | 'chef'
  /** Qui propose : « Camille », « Le client ». */
  autre: string
}) {
  const toast = useToast()
  const repondre = useAnswerReschedule(side)
  const r = b.reschedule
  if (!r || r.status !== 'pending' || r.proposedBy === side || r.proposedBy === 'admin') return null

  const tardif = r.kind === 'late'
  const motif = reasonLabel(r)
  const fin = new Date(
    new Date(r.to).getTime() + new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime(),
  )
  const courses = b.groceriesValidatedAt
    ? 'Déjà faites : le ticket est réglé comme prévu'
    : b.shoppingByClient
      ? 'À faire par vous, pour la nouvelle date'
      : 'Pas encore faites : rien n’est débité d’ici là'
  const lignes = [
    ['Plats', 'Inchangés'],
    ['Courses', courses],
    ['Prix et paiement', 'Inchangés, après la séance'],
  ]

  const decider = (decision: 'accepted' | 'declined') =>
    repondre.mutate(
      { id: b.id, decision },
      {
        onSuccess: () => {
          track('reschedule_answered', {
            side,
            decision,
            kind: r.kind ?? 'standard',
          })
          if (decision === 'accepted') toast.success('Nouvelle date acceptée')
          else toast.info('Report refusé', 'La prestation garde sa date.')
        },
        onError: (e) => toast.error('La réponse n’a pas été enregistrée', apiMessage(e)),
      },
    )

  return (
    <section
      className={
        tardif
          ? 'rounded-2xl border border-[var(--bad-ink)]/30 bg-[var(--bad-soft)] p-5'
          : 'rounded-2xl border border-amber/40 bg-amber-soft/60 p-5'
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
          {autre} propose de déplacer la séance
        </p>
        {r.expiresAt && (
          <span
            className={
              tardif
                ? 'inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--bad-ink)]'
                : 'inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-ink'
            }
          >
            Répondre avant le {longDate(r.expiresAt)}, {hour(r.expiresAt)}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mid">
        {motif && <>Raison : {motif.toLowerCase()}. </>}
        Nouvelle date proposée :{' '}
        <strong className="font-semibold text-navy">
          {longDate(r.to)}, {hour(r.to)} – {hour(fin.toISOString())}
        </strong>
        , au lieu du {longDate(r.from)}, {hour(r.from)}.
      </p>
      <dl className="mt-3 space-y-1 rounded-xl bg-paper/70 px-3 py-2.5 text-[13px]">
        {lignes.map(([k, v]) => (
          <div key={k} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-ink-mid">{k}</dt>
            <dd className="font-semibold text-navy">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => decider('accepted')}
          disabled={repondre.isPending}
          className="btn btn-amber text-xs"
        >
          Accepter le{' '}
          {new Date(r.to).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
            timeZone: 'Europe/Paris',
          })}
        </button>
        <button
          type="button"
          onClick={() => decider('declined')}
          disabled={repondre.isPending}
          className="btn btn-outline text-xs"
        >
          Refuser
        </button>
      </div>
      {r.expiresAt && (
        <p className="mt-2 text-[12.5px] text-ink-soft">
          Sans réponse avant le {longDate(r.expiresAt)} à {hour(r.expiresAt)}, la séance reste le{' '}
          {longDate(r.from)} à {hour(r.from)}.
        </p>
      )}
    </section>
  )
}
