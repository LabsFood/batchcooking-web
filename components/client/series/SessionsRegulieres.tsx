'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Pause, Play, Repeat } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import DatePicker from '@/components/shared/DatePicker'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import { useToast } from '@/components/shared/Toaster'
import { track } from '@/lib/analytics'
import { useChangerDate, useReglerSerie, type DateSerie, type Serie } from '@/lib/api/series'
import { platsLabel } from '@/lib/api/service-offers'
import { heures, jourDuRythme, jourLong, jourSeul, maj, nomDuJour } from '@/lib/client/series'
import { personnesLabel } from '@/lib/offres/supplements'
import { aParis, dayKey } from '@/lib/time'
import { cn } from '@/lib/utils'
import { ChangerLaDate, refusSerie } from './ChangerLaDate'

/** L'étiquette d'une date, sa couleur, et ce qu'on en dit dessous. */
function lire(d: DateSerie, prenom: string, semaines: number): { etat: string; ton: string; detail: string } {
  switch (d.state) {
    case 'to_confirm':
      return {
        etat: 'À confirmer',
        ton: 'status-warn',
        detail: d.proposedByChef
          ? `Nouvelle date proposée par ${prenom}`
          : `Avant le ${jourLong(d.confirmBy!)}`,
      }
    case 'held':
      return { etat: 'Gardée', ton: 'status-info', detail: `À confirmer dès le ${jourSeul(d.confirmFrom!)}` }
    case 'unavailable':
      return { etat: 'Pas disponible', ton: '', detail: `${prenom} n’est pas disponible à cette date` }
    case 'skipped':
      return { etat: 'Passée', ton: '', detail: semaines === 1 ? 'Rien de prévu cette semaine-là' : 'Rien de prévu ce jour-là' }
    case 'awaiting_card':
      return { etat: 'Carte à enregistrer', ton: 'status-warn', detail: 'La demande part une fois la carte enregistrée' }
    case 'awaiting_chef':
      return { etat: 'En attente', ton: 'status-info', detail: `${prenom} a 48 h pour répondre` }
    default:
      return { etat: 'Confirmée', ton: 'status-ok', detail: `Acceptée par ${prenom}` }
  }
}

/** « Vos sessions régulières » (maquette validée par MajorD le 27/12) : une carte par rythme. */
export function SessionsRegulieres({ serie }: { serie: Serie }) {
  const [geste, setGeste] = useState<'pause' | 'stop' | null>(null)
  const [aChanger, setAChanger] = useState<DateSerie | null>(null)
  const regler = useReglerSerie()
  const changer = useChangerDate()
  const toast = useToast()
  const { visibles, ...pages } = useParCinq(serie.dates)
  const prenom = serie.chef.displayName.split(' ')[0]
  const enPause = serie.pausedUntil !== null

  const fermer = () => {
    regler.reset()
    setGeste(null)
  }
  const appliquer = (g: 'pause' | 'resume' | 'stop', until?: string) =>
    regler.mutate(
      { id: serie.id, geste: g, until },
      {
        onSuccess: () => {
          track('serie_reglee', { geste: g })
          setGeste(null)
          toast.success(
            g === 'pause'
              ? 'Vos sessions sont en pause'
              : g === 'resume'
                ? 'Vos sessions reprennent'
                : 'Vos sessions régulières sont arrêtées',
          )
        },
        // La reprise n'a pas de fenêtre où lire le refus.
        onError: (e) =>
          g === 'resume' && toast.error('La pause continue', refusSerie(e, 'Réessayez dans un instant.')),
      },
    )
  const passer = (d: DateSerie) =>
    changer.mutate(
      { id: d.id, startsAt: null },
      {
        onSuccess: () =>
          toast.success('Date passée', 'Le créneau est libéré, vos autres dates ne changent pas.', {
            label: 'Annuler',
            onClick: () =>
              changer.mutate(
                { id: d.id, startsAt: d.startsAt },
                { onError: (e) => toast.error('Le créneau n’a pas pu être repris', refusSerie(e, 'Choisissez un autre jour.')) },
              ),
          }),
        onError: (e) => toast.error('La date n’a pas changé', refusSerie(e, 'Réessayez dans un instant.')),
      },
    )

  const engagees = serie.dates.filter((d) => d.booking)
  const maintien =
    engagees.length === 0
      ? null
      : engagees.length === 1
        ? `La session du ${jourLong(engagees[0].startsAt)} est maintenue. Vous pouvez l’annuler à part.`
        : `Vos ${engagees.length} sessions déjà confirmées sont maintenues. Vous pouvez les annuler à part.`

  return (
    <section className="panel overflow-hidden" aria-label="Vos sessions régulières">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-mid">
            <Repeat className="h-4 w-4" aria-hidden />
            Vos sessions régulières{' '}
            <InfoPopover label="Comment ça marche ?">
              Vos créneaux sont gardés à l’avance ; seules les sessions confirmées vous engagent.
            </InfoPopover>
          </p>
          <p className="mt-1 font-display text-xl font-bold text-navy">
            {jourDuRythme(serie.everyWeeks, serie.weekday)}, {heures(serie.startMinute, serie.durationMinutes)}
          </p>
          <p className="text-sm text-ink-mid">
            {[
              `Avec ${serie.chef.displayName}`,
              `formule ${serie.serviceOffer.name}`,
              [
                serie.mealsCount ? platsLabel(serie.mealsCount) : null,
                serie.persons ? `pour ${personnesLabel(serie.persons)}` : null,
              ]
                .filter(Boolean)
                .join(' '),
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
          {enPause && (
            <p className="mt-2 text-sm font-semibold text-amber-ink">
              En pause jusqu’au {jourLong(`${serie.pausedUntil}T12:00:00Z`)}
            </p>
          )}
        </div>
        <div className="flex gap-1.5">
          {enPause ? (
            <button
              type="button"
              disabled={regler.isPending}
              onClick={() => appliquer('resume')}
              className="btn btn-outline disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden />
              Reprendre maintenant
            </button>
          ) : (
            <button type="button" onClick={() => setGeste('pause')} className="btn btn-ghost">
              <Pause className="h-4 w-4" aria-hidden />
              Mettre en pause
            </button>
          )}
          <button type="button" onClick={() => setGeste('stop')} className="btn btn-ghost !text-red-700">
            Arrêter
          </button>
        </div>
      </div>

      {serie.dates.length > 0 && (
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {visibles.map((d) => {
            const { etat, ton, detail } = lire(d, prenom, serie.everyWeeks)
            return (
              <li
                key={d.id}
                className={cn(
                  'flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3',
                  d.state === 'to_confirm' && 'bg-[#FFFBF2] shadow-[inset_3px_0_0_var(--amber)]',
                )}
              >
                <span className="min-w-0 flex-1 basis-44">
                  <span className="block font-display text-[15px] font-bold text-navy">
                    {maj(jourLong(d.startsAt))}
                  </span>
                  <span className="block text-xs text-ink-soft">{detail}</span>
                </span>
                <span className={cn('status', ton)}>{etat}</span>
                <span className="flex w-full justify-end gap-1.5 sm:w-72">
                  {d.booking ? (
                    <Link href={`/espace-client/commandes/${d.booking.id}`} className="btn btn-ghost">
                      Détail
                    </Link>
                  ) : d.state === 'to_confirm' ? (
                    <>
                      <button type="button" onClick={() => setAChanger(d)} className="btn btn-ghost">
                        Changer la date
                      </button>
                      <Link href={`/espace-client/commandes/confirmer/${d.id}`} className="btn btn-outline">
                        Confirmer
                      </Link>
                    </>
                  ) : d.state === 'held' ? (
                    <button
                      type="button"
                      disabled={changer.isPending}
                      onClick={() => passer(d)}
                      className="btn btn-ghost disabled:opacity-60"
                    >
                      Passer cette date
                    </button>
                  ) : (
                    <button type="button" onClick={() => setAChanger(d)} className="btn btn-outline">
                      Autre jour
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {pages.pages > 1 && (
        <div className="border-t border-[var(--line)] pb-3 pt-2">
          <Pages {...pages} label="dates" />
        </div>
      )}

      {aChanger && (
        <ChangerLaDate
          date={aChanger}
          chef={serie.chef}
          offerId={serie.serviceOffer.id}
          onClose={() => setAChanger(null)}
        />
      )}
      {geste === 'pause' && (
        <MettreEnPause
          jour={nomDuJour(serie.weekday)}
          enCours={regler.isPending}
          erreur={regler.error ? refusSerie(regler.error, 'La pause n’a pas pu être enregistrée.') : null}
          onConfirm={(until) => appliquer('pause', until)}
          onClose={fermer}
        />
      )}
      <ConfirmDialog
        open={geste === 'stop'}
        onClose={fermer}
        onConfirm={() => appliquer('stop')}
        tone="danger"
        title="Arrêter vos sessions régulières ?"
        points={[
          'Les créneaux gardés sont libérés tout de suite, sans frais.',
          ...(maintien ? [maintien] : []),
          'Vous recevez un e-mail de confirmation.',
        ]}
        confirmLabel="Arrêter mes sessions régulières"
        cancelLabel="Garder mes sessions"
        alternative={
          enPause ? undefined : { label: 'Plutôt mettre en pause', onClick: () => setGeste('pause') }
        }
        pending={regler.isPending}
        error={regler.error ? refusSerie(regler.error, 'L’arrêt n’a pas pu être enregistré.') : null}
      />
    </section>
  )
}

function MettreEnPause({
  jour,
  enCours,
  erreur,
  onConfirm,
  onClose,
}: {
  jour: string
  enCours: boolean
  erreur: string | null
  onConfirm: (until: string) => void
  onClose: () => void
}) {
  /** De demain à six mois : au-delà, l'API refuse la pause. */
  const [[demain, fin]] = useState(() =>
    [1, 183].map((n) => {
      const d = aParis()
      d.setDate(d.getDate() + n)
      return d
    }),
  )
  const [reprise, setReprise] = useState<Date | undefined>()
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => reprise && onConfirm(dayKey(reprise))}
      title="Mettre vos sessions en pause"
      lead="Aucun créneau n’est gardé pendant la pause. Les sessions déjà confirmées sont maintenues."
      detail={`Au retour, le créneau du ${jour} est repris s’il est encore libre.`}
      confirmLabel="Mettre en pause"
      disabled={!reprise}
      pending={enCours}
      error={erreur}
    >
      <p className="mb-1.5 mt-4 text-xs font-semibold text-navy">
        Reprendre à partir du{' '}
        {reprise
          ? reprise.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
          : '…'}
        <span className="text-red-600"> *</span>
      </p>
      <DatePicker
        mode="single"
        className="mx-auto w-fit"
        selected={reprise}
        onSelect={setReprise}
        startMonth={demain}
        endMonth={fin}
        disabled={{ before: demain, after: fin }}
      />
    </ConfirmDialog>
  )
}
