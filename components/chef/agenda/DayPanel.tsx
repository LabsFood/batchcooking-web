'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CalendarOff, Loader2, Lock, MapPin, Repeat, Trash2, Users, X } from 'lucide-react'
import { thingsOn } from '@/components/chef/AgendaTimeGrid'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { TimeRange } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { atTime } from '@/lib/time'
import {
  closedReason,
  dayKey,
  minutesOf,
  minuteLabel,
  rangeLabel,
  toMinutes,
  useAddBlock,
  useRemoveBlock,
  useSaveAvailability,
  workingRanges,
  type Agenda,
  type AvailabilityException,
} from '@/lib/api/agenda'
import { apiMessage } from '@/lib/api/messages'

export function DayPanel({
  date,
  agenda,
  onClose,
}: {
  date: Date
  agenda: Agenda
  onClose: () => void
}) {
  const toast = useToast()
  const save = useSaveAvailability()
  const ajouterBloc = useAddBlock()
  const retirerBloc = useRemoveBlock()

  const { prestations, requests, blocks, held } = thingsOn(date, agenda)
  const ranges = workingRanges(date, agenda.schedule)
  const ferme = closedReason(date, agenda.schedule)
  const cle = dayKey(date)

  const [bloc, setBloc] = useState({ from: '14:00', to: '16:00' })
  const [motif, setMotif] = useState('')
  const [aFermer, setAFermer] = useState(false)

  /** Pose ou retire une exception sur cette date, l'horaire partant d'un bloc. */
  function changerExceptions(next: AvailabilityException[]) {
    const s = agenda.schedule
    save.mutate(
      { weekly: s.weekly, exceptions: next, version: s.version },
      {
        onError: (e) =>
          toast.error(
            'La journée n’a pas été modifiée',
            apiMessage(e),
          ),
      },
    )
  }

  const fermer = () =>
    changerExceptions([
      ...agenda.schedule.exceptions.filter((e) => e.date !== cle),
      { date: cle, kind: 'closed', reason: motif.trim() || undefined },
    ])

  const rouvrir = () =>
    changerExceptions(
      agenda.schedule.exceptions.filter((e) => !(e.date === cle && e.kind === 'closed')),
    )

  return (
    <Card
      title={date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
      action={
        <button
          onClick={onClose}
          aria-label="Fermer le panneau"
          className="hit flex h-8 w-8 items-center justify-center rounded-full text-ink-soft hover:bg-cream-soft hover:text-navy"
        >
          <X className="h-4 w-4" />
        </button>
      }
    >
      {/* Les heures de la journée */}
      {ferme !== null ? (
        <div className="rounded-xl bg-cream-soft px-3.5 py-3">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-navy">
            <CalendarOff className="h-4 w-4 text-ink-soft" aria-hidden /> Journée fermée
          </p>
          {ferme && <p className="mt-0.5 text-[12px] text-ink-mid">{ferme}</p>}
          <button
            onClick={rouvrir}
            disabled={save.isPending}
            className="btn btn-outline mt-2.5 text-xs"
          >
            {save.isPending && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
            Rouvrir cette journée
          </button>
        </div>
      ) : (
        <>
          <p className="text-[13px] text-ink-mid">
            {ranges.length === 0
              ? 'Vous ne travaillez pas ce jour-là.'
              : `Vous travaillez ${ranges
                  .map((r) => rangeLabel(r.startMinute, r.endMinute))
                  .join(' et ')}.`}
          </p>
          <button
            onClick={() => setAFermer(true)}
            disabled={save.isPending}
            className="btn btn-outline mt-2.5 text-xs"
          >
            <CalendarOff className="h-3.5 w-3.5" aria-hidden /> Fermer cette journée
          </button>
        </>
      )}

      {/* Ce qui s'y passe */}
      <div className="mt-4 space-y-2 border-t border-[rgba(31,42,55,0.07)] pt-4">
        {prestations.length + requests.length + blocks.length + held.length === 0 ? (
          <p className="text-[13px] text-ink-soft">Rien de prévu ce jour-là.</p>
        ) : (
          <>
            {prestations.map((p) => (
              <Link
                key={p.id}
                href="/espace-chef/prestations"
                className="block rounded-xl bg-navy p-3 text-white transition-opacity hover:opacity-90"
              >
                <p className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                  {p.client?.name ?? 'Client'}
                  <span className="font-mono text-xs text-white/70">{p.timeSlot}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-white/70">
                  {p.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden /> {p.city}
                    </span>
                  )}
                  {p.persons != null && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" aria-hidden /> {p.persons}
                    </span>
                  )}
                </p>
                {p.rescheduleTo && (
                  <p className="mt-1 text-xs text-amber">
                    Report proposé — une réponse est attendue
                  </p>
                )}
              </Link>
            ))}

            {requests.map((r) => (
              <Link
                key={r.id}
                href="/espace-chef/offres"
                className="block rounded-xl border-[1.5px] border-dashed border-amber bg-amber-soft/60 p-3 transition-colors hover:bg-amber-soft"
              >
                <p className="text-[13px] font-semibold text-navy">
                  {r.title ?? 'Demande sur-mesure'}
                </p>
                <p className="mt-0.5 text-xs text-ink-mid">
                  {r.stage === 'to_answer'
                    ? 'À chiffrer'
                    : 'Offre envoyée, en attente du client'}
                  {r.city ? ` · ${r.city}` : ''}
                </p>
              </Link>
            ))}

            {held.map((h) => (
              <div key={h.id} className="rounded-xl border-[1.5px] border-dashed border-navy p-3 text-navy">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 truncate">{h.client.name ?? 'Client régulier'}</span>
                </p>
                <p className="mt-0.5 text-xs text-ink-mid">
                  Gardé, {minuteLabel(minutesOf(h.startsAt))}–{minuteLabel(minutesOf(h.endsAt))} : le client
                  doit encore le confirmer.
                </p>
              </div>
            ))}

            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-2 rounded-xl bg-cream-soft p-3 text-[13px]"
              >
                <Lock className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-ink-mid">
                  {b.reason || 'Indisponible'}
                  <span className="ml-1.5 font-mono text-xs text-ink-soft">
                    {minuteLabel(minutesOf(b.startsAt))}–{minuteLabel(minutesOf(b.endsAt))}
                  </span>
                </span>
                <button
                  onClick={() =>
                    retirerBloc.mutate(b.id, {
                      onSuccess: () => toast.success('Créneau libéré'),
                      onError: () => toast.error('Le créneau n’a pas été libéré'),
                    })
                  }
                  aria-label="Libérer ce créneau"
                  className="shrink-0 text-ink-soft hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Bloquer un créneau */}
      {ferme === null && (
        <div className="mt-4 border-t border-[rgba(31,42,55,0.07)] pt-4">
          <p className="text-[13px] font-semibold text-navy">Bloquer un créneau</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
            Un rendez-vous, une course : personne ne pourra réserver dessus.
          </p>
          <TimeRange
            idPrefix="bloc"
            from={bloc.from}
            to={bloc.to}
            onChange={setBloc}
            presets={[
              { label: 'Matin', from: '09:00', to: '12:00' },
              { label: 'Après-midi', from: '14:00', to: '18:00' },
              { label: 'Journée', from: '09:00', to: '18:00' },
            ]}
            className="mt-2"
          />
          <input
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder="Motif (pour vous seul)"
            className="input-base mt-2 py-2"
          />
          <button
            onClick={() =>
              ajouterBloc.mutate(
                {
                  startsAt: atTime(date, bloc.from).toISOString(),
                  endsAt: atTime(date, bloc.to).toISOString(),
                  reason: motif.trim() || undefined,
                },
                {
                  onSuccess: () => {
                    setMotif('')
                    toast.success('Créneau bloqué')
                  },
                  onError: (e) =>
                    toast.error(
                      'Le créneau n’a pas été bloqué',
                      apiMessage(e),
                    ),
                },
              )
            }
            disabled={ajouterBloc.isPending || toMinutes(bloc.to) <= toMinutes(bloc.from)}
            className="btn btn-outline mt-2 w-full justify-center text-xs disabled:opacity-55"
          >
            {ajouterBloc.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden />
            )}
            Bloquer ce créneau
          </button>
        </div>
      )}

      <ConfirmDialog
        open={aFermer}
        onClose={() => setAFermer(false)}
        onConfirm={() => {
          fermer()
          setAFermer(false)
        }}
        pending={save.isPending}
        tone="danger"
        title="Fermer cette journée ?"
        lead="Aucun client ne pourra réserver ce jour-là, quelle que soit votre semaine type."
        detail={
          prestations.length > 0
            ? `${prestations.length} prestation${prestations.length > 1 ? 's' : ''} déjà acceptée${prestations.length > 1 ? 's' : ''} ce jour-là ne bouge${prestations.length > 1 ? 'nt' : ''} pas : à vous de prévenir votre client.`
            : 'Le motif reste privé : il ne sort jamais vers un client.'
        }
        confirmLabel="Fermer la journée"
      >
        <input
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="Motif (vacances, repos…)"
          className="input-base mt-4 py-2"
        />
      </ConfirmDialog>
    </Card>
  )
}
