'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { AlertTriangle, CalendarClock, ClipboardList, Clock, Info, RotateCw } from 'lucide-react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import ApprovalGate from '@/components/chef/ApprovalGate'
import {
  bookingPortions,
  longDate,
  nextTransition,
  useAllChefBookings,
  type Booking,
} from '@/lib/api/bookings'
import { A_FAIRE, correspond, sections, useFiltresListe, useOptions } from '@/lib/sessions/liste'
import {
  BarreSessions,
  ResumeFiltres,
  TitreMois,
  TitreSection,
} from '@/components/sessions/BarreSessions'
import { BandeauAFaire } from '@/components/sessions/BandeauAFaire'
import { aAccepter, reportARepondre } from '@/lib/sessions/chef'
import { track } from '@/lib/analytics'
import { useVue, type Vue } from '@/lib/chef/vue'
import {
  aFaire,
  CATALOGUE,
  etiquette,
  montant,
  quandCourt,
  resteAvant,
  temps,
  textesCherches,
} from './outils'
import { MissionCard, MissionRow } from './MissionCards'

export function ListePrestations({ ouvrir }: { ouvrir: (id: string) => void }) {
  const [filtres, changer] = useFiltresListe()
  const [vue, setVue] = useVue('prestations')
  const query = useAllChefBookings()

  const missions = useMemo(() => query.data ?? [], [query.data])
  const trouvees = useMemo(
    () => missions.filter((m) => correspond(textesCherches(m), filtres.recherche)),
    [missions, filtres.recherche],
  )
  const options = useOptions(trouvees, CATALOGUE, etiquette)
  const liste = trouvees.filter((m) =>
    !filtres.statut ? true : filtres.statut === A_FAIRE ? aFaire(m) : etiquette(m) === filtres.statut,
  )
  const { aVenir, passees, nbPassees } = sections(liste, filtres.tri, montant)
  const actif = filtres.recherche.trim() !== '' || filtres.statut !== null
  const effacer = () => changer({ recherche: '', statut: null })

  // La plus urgente : la demande dont le délai de réponse expire le premier, puis le report, puis l'étape.
  const urgentes = missions.filter(aFaire).sort((a, b) => {
    const rang = (x: Booking) => (aAccepter(x) ? 0 : reportARepondre(x) ? 1 : 2)
    const limite = (x: Booking) =>
      aAccepter(x)
        ? temps(x.request?.acceptBy)
        : reportARepondre(x)
          ? temps(x.reschedule?.expiresAt)
          : temps(x.startsAt)
    return rang(a) - rang(b) || limite(a) - limite(b)
  })

  return (
    <ChefPage title="Prestations" subtitle="Vos sessions à venir, en cours et passées.">
      <div className="space-y-5">
        <ApprovalGate quoi="Vos prestations s’ouvrent" />

        {query.isLoadingError ? (
          <Card>
            <p className="flex items-start gap-2 font-display text-lg font-bold text-navy">
              <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-red-700" aria-hidden />
              Vos prestations n’ont pas pu être chargées
            </p>
            <p className="mt-1.5 text-sm text-ink-mid">Rien n’est perdu.</p>
            <button onClick={() => query.refetch()} className="btn btn-primary mt-4 text-xs">
              <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
            </button>
          </Card>
        ) : query.isPending ? (
          <SkeletonGroup className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <MissionCardSkeleton key={i} />
            ))}
          </SkeletonGroup>
        ) : missions.length === 0 ? (
          <Card>
            <Empty text="Aucune prestation pour l’instant. Elles apparaîtront ici dès qu’un client réservera avec vous." />
            <p className="mt-2 flex items-start gap-2 px-1 text-[12px] leading-relaxed text-ink-soft">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Pour être réservable, il faut des horaires de travail posés dans votre{' '}
              <Link href="/espace-chef/agenda" className="font-semibold text-amber-ink">
                agenda
              </Link>{' '}
              — sans eux, aucun créneau n’est proposé aux clients.
            </p>
          </Card>
        ) : (
          <>
            {urgentes[0] && (
              <BandeauPrestation
                m={urgentes[0]}
                ouvrir={(id) => {
                  track('prestation_repondre', { depuis: 'bandeau', motif: aAccepter(urgentes[0]) ? 'demande' : reportARepondre(urgentes[0]) ? 'report' : 'etape' })
                  ouvrir(id)
                }}
                autres={{ n: urgentes.length - 1, voir: () => changer({ statut: A_FAIRE, recherche: '' }) }}
              />
            )}

            <div className="space-y-2">
              <BarreSessions
                filtres={filtres}
                changer={changer}
                options={options}
                total={trouvees.length}
                nbAFaire={trouvees.filter(aFaire).length}
                placeholder="Client, plat, ville, date, référence…"
                vue={vue}
                choisirVue={setVue}
                ecran="prestations"
              />
              <ResumeFiltres n={liste.length} mot="prestation" actif={actif} effacer={effacer} />
            </div>

            {liste.length === 0 ? (
              <Card>
                <Empty
                  text={
                    filtres.recherche.trim()
                      ? `Aucune prestation ne correspond à « ${filtres.recherche.trim()} ».`
                      : 'Aucune prestation avec ce statut.'
                  }
                />
                <div className="pb-2 text-center">
                  <button type="button" onClick={effacer} className="btn btn-outline text-xs">
                    Effacer les filtres
                  </button>
                </div>
              </Card>
            ) : (
              <>
                {aVenir.length > 0 && (
                  <section className="space-y-3">
                    <TitreSection
                      titre="À venir"
                      detail={`${aVenir.length} prestation${aVenir.length > 1 ? 's' : ''}`}
                    />
                    <RenduMissions vue={vue} items={aVenir} ouvrir={ouvrir} recherche={filtres.recherche} />
                  </section>
                )}
                {nbPassees > 0 && (
                  <section className="space-y-3">
                    <TitreSection
                      titre="Passées"
                      detail={`${nbPassees} prestation${nbPassees > 1 ? 's' : ''}`}
                    />
                    {passees.map((g) => (
                      <div key={g.mois} className="space-y-3">
                        <TitreMois mois={g.mois} />
                        <RenduMissions vue={vue} items={g.items} ouvrir={ouvrir} recherche={filtres.recherche} />
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
    </ChefPage>
  )
}

function BandeauPrestation({
  m,
  ouvrir,
  autres,
}: {
  m: Booking
  ouvrir: (id: string) => void
  autres: { n: number; voir: () => void }
}) {
  const client = m.client?.name ?? 'Un client'
  const quand = longDate(m.startsAt) ?? 'une date à confirmer'
  const portions = bookingPortions(m)
  if (aAccepter(m)) {
    const limite = quandCourt(m.request?.acceptBy)
    const reste = resteAvant(m.request?.acceptBy)
    return (
      <BandeauAFaire
        Icon={Clock}
        titre={`${client} attend votre réponse`}
        action={{ label: 'Répondre', onClick: () => ouvrir(m.id) }}
        autres={autres}
      >
        Demande pour le <strong className="font-semibold text-navy">{quand}</strong>
        {portions > 0 ? ` · ${portions.toLocaleString('fr-FR')} portions` : ''}
        {limite ? (
          <>
            {' · '}à accepter avant le <strong className="font-semibold text-navy">{limite}</strong>
            {reste ? `, ${reste}` : ''}
          </>
        ) : null}
        .
      </BandeauAFaire>
    )
  }
  if (reportARepondre(m)) {
    return (
      <BandeauAFaire
        Icon={CalendarClock}
        titre={`${client} propose un report`}
        action={{ label: 'Voir le report', onClick: () => ouvrir(m.id) }}
        autres={autres}
      >
        La session du <strong className="font-semibold text-navy">{quand}</strong> passerait au{' '}
        <strong className="font-semibold text-navy">{longDate(m.reschedule?.to) ?? 'nouveau créneau'}</strong>.
      </BandeauAFaire>
    )
  }
  const suite = nextTransition(m)
  return (
    <BandeauAFaire
      Icon={ClipboardList}
      titre={`${client} · ${quand}`}
      action={{ label: 'Ouvrir la prestation', onClick: () => ouvrir(m.id) }}
      autres={autres}
    >
      Prochaine étape : <strong className="font-semibold text-navy">{suite?.label.toLowerCase()}</strong>.
    </BandeauAFaire>
  )
}

function RenduMissions({
  vue,
  items,
  ouvrir,
  recherche,
}: {
  vue: Vue
  items: Booking[]
  ouvrir: (id: string) => void
  recherche: string
}) {
  if (vue === 'liste') {
    return (
      <ul className="panel divide-y divide-[var(--line)] overflow-hidden">
        {items.map((m) => (
          <MissionRow key={m.id} mission={m} onOpen={() => ouvrir(m.id)} recherche={recherche} />
        ))}
      </ul>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {items.map((m) => (
        <MissionCard key={m.id} mission={m} onOpen={() => ouvrir(m.id)} recherche={recherche} />
      ))}
    </div>
  )
}

// ── La carte d'une prestation ───────────────────────────────────────────────

/** Même découpage que `MissionCard` : référence, client, date ; statut et net à droite ; pied. */
function MissionCardSkeleton() {
  return (
    <SkeletonCard className="flex flex-col rounded-2xl p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-5 w-56 max-w-full" />
        </div>
        <Skeleton className="h-12 w-24" />
      </div>
      <div className="mt-3 flex gap-1.5">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[rgba(31,42,55,0.08)] pt-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
    </SkeletonCard>
  )
}
