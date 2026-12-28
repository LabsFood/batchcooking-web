'use client'

import { Onglets } from '@/components/shared/Onglets'
import { useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react'
import AgendaTimeGrid, { type GridPick } from '@/components/chef/AgendaTimeGrid'
import { CalendarFeedCard } from '@/components/chef/agenda/CalendarFeedCard'
import { CreneauDialog } from '@/components/chef/agenda/CreneauDialog'
import ApprovalGate from '@/components/chef/ApprovalGate'
import ChefPage, { Card } from '@/components/chef/ChefPage'
import DatePicker from '@/components/shared/DatePicker'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { aParis } from '@/lib/time'
import {
  dayKey,
  useAgenda,
  useAgendaSummary,
  useAvailability,
  weekdayIndex,
} from '@/lib/api/agenda'
import { MOIS, addDays } from '@/components/chef/agenda/jours'
import { MonthView } from '@/components/chef/agenda/MonthView'
import { YearView } from '@/components/chef/agenda/YearView'
import { SlotsCard } from '@/components/chef/agenda/SlotsCard'
import { DayPanel } from '@/components/chef/agenda/DayPanel'
import { HoursEditor } from '@/components/chef/agenda/HoursEditor'

/* ─────────────────────────────────────────────────────────────────────────────
   Agenda.

   Trois échelles sur les données de l'API : `GET /chef/agenda` rend la fusion
   déjà faite (horaire, prestations, demandes, blocs) pour une fenêtre de 42
   jours au plus, et `GET /chef/agenda/summary` donne le compte par mois.

   Ce qu'un agenda doit faire, et que des listes ne font pas : montrer le temps
   **à l'échelle**. Le jour et la semaine sont donc une vraie grille horaire —
   une prestation de 9 h à 13 h y occupe quatre heures de hauteur, les trous se
   voient, et deux rendez-vous qui se chevauchent se posent côte à côte. Le
   mois, lui, n'a pas besoin de la grille : il a besoin de dire d'un coup d'œil
   quels jours sont pris, fermés, ou encore libres — c'est le calendrier
   partagé (`react-day-picker`) qui le fait, avec ses pastilles.

   Deux choses distinctes, qu'il faut garder distinctes :

   - **les horaires** (`PUT /chef/availability`) sont une trame hebdomadaire et
     des exceptions sur une date. On enregistre tout d'un bloc avec le
     `version` relu — une sauvegarde depuis un onglet périmé est refusée
     plutôt que d'écraser l'autre ;
   - **les blocs** (`POST /chef/agenda/blocks`) prennent deux heures un jour
     donné. Une journée entière se ferme dans les horaires, pas ici.

   Sans horaires, aucun créneau n'est proposé aux clients : l'écran le dit en
   premier, et la carte « Ce qu'un client voit » le prouve en appelant la même
   route que le public (`GET /chef/availability/slots`).
   ───────────────────────────────────────────────────────────────────────────── */

type View = 'day' | 'week' | 'month' | 'year'

/** Le lundi de la semaine de `d`. */
const mondayOf = (d: Date) => addDays(d, -weekdayIndex(d))

/** La fenêtre que l'API doit rendre pour la vue courante. */
function windowOf(view: View, cursor: Date): { from: Date; to: Date } {
  if (view === 'day') return { from: cursor, to: addDays(cursor, 1) }
  if (view === 'week') {
    const lundi = mondayOf(cursor)
    return { from: lundi, to: addDays(lundi, 7) }
  }
  // Mois : la grille de six semaines, bornée à 42 jours comme l'API l'exige.
  const premier = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const debut = mondayOf(premier)
  return { from: debut, to: addDays(debut, 42) }
}

export default function ChefAgendaPage() {
  const [view, setView] = useState<View>('week')
  const [cursor, setCursor] = useState(() => aParis())
  const [selected, setSelected] = useState<Date | null>(null)
  /** Le clic sur la grille (06/12, N° 18) : bloquer, modifier, ouvrir. */
  const [pick, setPick] = useState<GridPick | null>(null)

  const { from, to } = windowOf(view === 'year' ? 'month' : view, cursor)
  const agenda = useAgenda(
    view === 'year' ? undefined : dayKey(from),
    view === 'year' ? undefined : dayKey(to),
  )
  const annee = useAgendaSummary(cursor.getFullYear())
  const horaires = useAvailability()

  const pasDHoraires =
    (agenda.data && agenda.data.scheduled === false) ||
    (horaires.data && horaires.data.scheduled === false)

  const deplacer = (dir: 1 | -1) => {
    const d = new Date(cursor)
    if (view === 'day') d.setDate(d.getDate() + dir)
    else if (view === 'week') d.setDate(d.getDate() + 7 * dir)
    else if (view === 'month') d.setMonth(d.getMonth() + dir)
    else d.setFullYear(d.getFullYear() + dir)
    setCursor(d)
    setSelected(null)
  }

  const titre =
    view === 'day'
      ? cursor.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      : view === 'week'
        ? `Semaine du ${mondayOf(cursor).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
        : view === 'month'
          ? `${MOIS[cursor.getMonth()]} ${cursor.getFullYear()}`
          : String(cursor.getFullYear())

  const jour = selected ?? (view === 'day' ? cursor : null)

  /** Les colonnes de la grille : une le jour, sept la semaine. */
  const colonnes = useMemo(
    () =>
      view === 'day'
        ? [cursor]
        : Array.from({ length: 7 }, (_, i) => addDays(mondayOf(cursor), i)),
    [view, cursor],
  )

  return (
    <ChefPage title="Agenda" subtitle="Vos horaires, vos prestations et vos demandes.">
      <div className="space-y-5">
        <ApprovalGate quoi="Votre agenda s’écrit" />

        {pasDHoraires && (
          <Card className="!border-amber/40 !bg-amber-soft/50">
            <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
              Aucun horaire de travail posé
            </p>
            <p className="mt-1.5 max-w-prose text-[13px] leading-relaxed text-ink-mid">
              Tant qu’ils ne sont pas renseignés, aucun créneau n’est proposé aux
              clients : personne ne peut vous réserver. Posez votre semaine
              type ci-dessous — vous l’ajusterez jour par jour ensuite.
            </p>
          </Card>
        )}

        {/* ── Barre de navigation ─────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              onClick={() => deplacer(-1)}
              aria-label="Période précédente"
              className="hit flex h-9 w-9 items-center justify-center rounded-full text-ink-mid hover:bg-paper hover:text-navy"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="min-w-44 px-1 text-center font-display text-base font-bold cap-first text-navy">
              {titre}
            </p>
            <button
              onClick={() => deplacer(1)}
              aria-label="Période suivante"
              className="hit flex h-9 w-9 items-center justify-center rounded-full text-ink-mid hover:bg-paper hover:text-navy"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setCursor(aParis())
                setSelected(null)
              }}
              className="ml-1 rounded-full px-3 py-1.5 text-xs font-semibold text-ink-mid hover:bg-paper hover:text-navy"
            >
              Aujourd’hui
            </button>
          </div>

          <Onglets
            label="Échelle de l’agenda"
            value={view}
            onChange={(v) => {
              setView(v)
              setSelected(null)
            }}
            items={[
              { id: 'day', label: 'Jour' },
              { id: 'week', label: 'Semaine' },
              { id: 'month', label: 'Mois' },
              { id: 'year', label: 'Année' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* ── Le calendrier ────────────────────────────────────────────── */}
          <div className="space-y-5">
            {view === 'year' ? (
              <YearView
                query={annee}
                onOpenMonth={(m) => {
                  setCursor(new Date(cursor.getFullYear(), m - 1, 1))
                  setView('month')
                }}
              />
            ) : agenda.isLoadingError ? (
              <Card>
                <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden />
                  L’agenda n’a pas pu être chargé
                </p>
                <button onClick={() => agenda.refetch()} className="btn btn-primary mt-4 text-xs">
                  <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
                </button>
              </Card>
            ) : agenda.isPending ? (
              // Le mois : l'en-tête, puis sept colonnes sur cinq semaines.
              <SkeletonGroup>
                <SkeletonCard className="h-[32rem] rounded-2xl lg:p-6">
                  <Skeleton className="mb-4 h-8 w-48" />
                  <div className="grid grid-cols-7 gap-2">
                    {Array.from({ length: 35 }, (_, i) => (
                      <Skeleton key={i} className="h-16 rounded-xl" />
                    ))}
                  </div>
                </SkeletonCard>
              </SkeletonGroup>
            ) : view === 'month' ? (
              <MonthView
                month={cursor}
                agenda={agenda.data}
                selected={jour}
                onSelect={setSelected}
                onMonthChange={(m) => {
                  setCursor(m)
                  setSelected(null)
                }}
              />
            ) : (
              <AgendaTimeGrid
                days={colonnes}
                agenda={agenda.data}
                selected={jour}
                onSelect={setSelected}
                onPick={(p) => {
                  setSelected(p.date)
                  setPick(p)
                }}
              />
            )}
          </div>

          {/* ── Le panneau ───────────────────────────────────────────────── */}
          <aside className="space-y-5">
            {jour && agenda.data && (
              <DayPanel date={jour} agenda={agenda.data} onClose={() => setSelected(null)} />
            )}

            {view !== 'month' && view !== 'year' && (
              <Card title="Aller à une date">
                <DatePicker
                  mode="single"
                  selected={jour ?? cursor}
                  month={cursor}
                  onMonthChange={setCursor}
                  onSelect={(d) => {
                    if (!d) return
                    setCursor(d)
                    setSelected(d)
                  }}
                  className="mx-auto w-fit"
                />
              </Card>
            )}

            <SlotsCard date={jour ?? cursor} />

            <HoursEditor />

            <CalendarFeedCard />
          </aside>
        </div>
      </div>

      {agenda.data && (
        <CreneauDialog pick={pick} agenda={agenda.data} onClose={() => setPick(null)} />
      )}
    </ChefPage>
  )
}
