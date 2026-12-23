'use client'

import { Suspense, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { fadeUp } from '@/lib/motion'
import { AllergyBadge } from '@/components/shared/AllergyStatus'
import { Prix } from '@/components/shared/Prix'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ChefHat,
  Clock,
  CreditCard,
  MapPin,
  RotateCw,
  Search,
  UtensilsCrossed,
} from 'lucide-react'
import {
  bookingMealNames,
  bookingLabel,
  bookingStatusTone,
  euros,
  isBookingOpen,
  longDate,
  slot,
  useAllMyBookings,
  type Booking,
} from '@/lib/api/bookings'
import { useVue } from '@/lib/chef/vue'
import {
  A_FAIRE,
  correspond,
  jourComplet,
  sections,
  useFiltresListe,
  useOptions,
  type StatutConnu,
} from '@/lib/sessions/liste'
import {
  BarreSessions,
  ResumeFiltres,
  TitreMois,
  TitreSection,
} from '@/components/sessions/BarreSessions'
import { BandeauAFaire } from '@/components/sessions/BandeauAFaire'
import { Surligne } from '@/components/sessions/Surligne'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   Mes sessions — `GET /me/bookings`, toutes les pages (refonte du 01/12, A19).

   En tête, la seule chose qui attend le client, la plus urgente : une session à
   régler (c'est le paiement qui confirme, et le créneau n'est tenu que 72 h),
   une carte à enregistrer, un report proposé par le batch cooker. Puis la barre
   (recherche, Statut, Tri, Cartes / Liste) et deux sections : « À venir », puis
   « Passées » rangées par mois.

   `amountAfterTax`, le reste à charge après crédit d'impôt, vient de l'API : une
   formule peut avoir son propre prix après crédit, on ne le recalcule pas ici.

   Une session passée ou annulée ne montre plus l'alerte allergies : elle ne sert
   qu'avant la session. Une annulée sans paiement dit « Rien à régler ».
   ───────────────────────────────────────────────────────────────────────────── */

/** CGV V1 : une demande (`request`) ne se règle qu'après la session. */
const aRegler = (b: Booking) => b.status === 'pending' && !b.request && !b.proposal
/** Une proposition du batch cooker (15/12) : à accepter ou refuser avant de régler quoi que ce soit. */
const propositionARepondre = (b: Booking) => b.proposal?.state === 'awaiting' && b.status === 'pending'
const carteAEnregistrer = (b: Booking) => b.request?.state === 'awaiting_card' && b.status === 'pending'
const reportARepondre = (b: Booking) =>
  b.reschedule?.status === 'pending' && b.reschedule.proposedBy === 'chef' && isBookingOpen(b)

/** Ce qui attend un geste du client. */
const aFaire = (b: Booking) =>
  aRegler(b) || propositionARepondre(b) || carteAEnregistrer(b) || reportARepondre(b)

/** L'étiquette lue sur la carte : c'est elle que le menu Statut filtre. */
const etiquette = (b: Booking) =>
  b.withdrawnAt ? 'Rétractée' : aRegler(b) ? 'À régler' : bookingLabel(b)

const CATALOGUE: StatutConnu[] = [
  { label: 'À régler', groupe: 'faire', toujours: true },
  { label: 'Carte bancaire à enregistrer', groupe: 'faire' },
  { label: 'En attente du batch cooker', groupe: 'cours' },
  { label: 'Confirmée', groupe: 'cours', toujours: true },
  { label: 'Courses en cours', groupe: 'cours' },
  { label: 'En cuisine', groupe: 'cours' },
  { label: 'Réalisée', groupe: 'historique', toujours: true },
  { label: 'Terminée', groupe: 'historique', toujours: true },
  { label: 'Annulée', groupe: 'historique', toujours: true },
  { label: 'Rétractée', groupe: 'historique' },
  { label: 'Refusée', groupe: 'historique' },
  { label: 'Sans réponse', groupe: 'historique' },
  { label: 'En litige', groupe: 'historique', toujours: true },
]

/** Le créneau n'est tenu que 72 h après la réservation. */
const TENU_MS = 72 * 3600 * 1000
const echeance = (b: Booking) => (b.createdAt ? new Date(b.createdAt).getTime() + TENU_MS : null)

/** Les heures pleines avant l'échéance, jamais négatives. */
function heuresRestantes(fin: number | null): number | null {
  return fin ? Math.max(0, Math.floor((fin - Date.now()) / 3600_000)) : null
}

const montant = (b: Booking) => b.amountAfterTax ?? b.amountTtc ?? 0

const textesCherches = (b: Booking) => [
  b.reference,
  b.chef?.displayName,
  b.city,
  etiquette(b),
  jourComplet(b.startsAt),
  ...bookingMealNames(b),
]

const recommanderHref = (b: Booking) => {
  if (!b.chef?.id) return null
  const plats = (b.meals ?? []).map((m) => m.mealId).filter(Boolean)
  const p = new URLSearchParams({ chef: b.chef.id })
  if (plats.length) p.set('meals', plats.join(','))
  return `/espace-client/reservation?${p}`
}

export default function OrdersListPage() {
  return (
    <Suspense fallback={<Squelette />}>
      <MesSessions />
    </Suspense>
  )
}

function MesSessions() {
  const query = useAllMyBookings()
  const [filtres, changer] = useFiltresListe()
  const [vue, choisirVue] = useVue('sessions')
  // Une seule lecture de l'heure, au montage : le rendu reste pur.
  const [maintenant] = useState(() => new Date())

  const toutes = useMemo(() => query.data ?? [], [query.data])
  const trouvees = useMemo(
    () => toutes.filter((b) => correspond(textesCherches(b), filtres.recherche)),
    [toutes, filtres.recherche],
  )
  const options = useOptions(trouvees, CATALOGUE, etiquette)
  const liste = trouvees.filter((b) =>
    !filtres.statut ? true : filtres.statut === A_FAIRE ? aFaire(b) : etiquette(b) === filtres.statut,
  )
  const { aVenir, passees, nbPassees } = sections(liste, filtres.tri, montant, maintenant)
  const actif = filtres.recherche.trim() !== '' || filtres.statut !== null

  // La plus urgente : le règlement dont le créneau expire le premier, puis la carte, puis le report.
  const urgentes = [...toutes.filter(aFaire)].sort((a, b) => {
    const rang = (x: Booking) =>
      aRegler(x) || propositionARepondre(x) ? 0 : carteAEnregistrer(x) ? 1 : 2
    return (
      rang(a) - rang(b) ||
      (echeance(a) ?? Infinity) - (echeance(b) ?? Infinity) ||
      new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    )
  })
  const urgente = urgentes[0]

  if (query.isError) {
    return (
      <div className="rounded-2xl card-shell p-6">
        <p className="flex items-start gap-2 font-display text-lg font-bold text-navy">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-red-700" aria-hidden />
          Vos sessions n’ont pas pu être chargées
        </p>
        <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink-mid">
          Rien n’est perdu : réessayez dans un instant.
        </p>
        <button onClick={() => query.refetch()} className="btn btn-primary mt-4 text-xs">
          <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
        </button>
      </div>
    )
  }

  if (query.isPending) return <Squelette />

  if (toutes.length === 0) {
    return (
      <div className="rounded-2xl card-shell px-6 py-14 text-center">
        <UtensilsCrossed className="mx-auto h-7 w-7 text-ink-soft" aria-hidden />
        <p className="mt-3 font-display text-lg font-bold text-navy">Aucune session pour l’instant</p>
        <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-mid">
          Choisissez un batch cooker et les plats que vous voulez retrouver dans votre frigo : votre
          première session apparaîtra ici.
        </p>
        <Link href="/espace-client/reservation" className="btn btn-primary mt-5 text-xs">
          Voir les cartes de la semaine
          <ArrowRight className="icon-arrow h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    )
  }

  const effacer = () => changer({ recherche: '', statut: null })

  return (
    <div className="space-y-5">
      {urgente && (
        <BandeauSession
          b={urgente}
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
          placeholder="Référence, batch cooker, plat, ville…"
          vue={vue}
          choisirVue={choisirVue}
          ecran="sessions"
        />
        <ResumeFiltres n={liste.length} mot="session" actif={actif} effacer={effacer} />
      </div>

      {liste.length === 0 ? (
        <div className="rounded-2xl card-shell px-6 py-12 text-center">
          <Search className="mx-auto h-6 w-6 text-ink-soft" aria-hidden />
          <p className="mt-3 font-display text-lg font-bold text-navy">
            {filtres.recherche.trim()
              ? `Aucune session ne correspond à « ${filtres.recherche.trim()} »`
              : 'Aucune session avec ce statut'}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-mid">
            La recherche porte sur la référence, le batch cooker, les plats et la ville.
          </p>
          <button type="button" onClick={effacer} className="btn btn-outline mt-5 text-xs">
            Effacer les filtres
          </button>
        </div>
      ) : (
        <>
          {aVenir.length > 0 && (
            <section className="space-y-3">
              <TitreSection
                titre="À venir"
                detail={`${aVenir.length} session${aVenir.length > 1 ? 's' : ''}`}
              />
              <Rendu vue={vue} items={aVenir} recherche={filtres.recherche} />
            </section>
          )}
          {nbPassees > 0 && (
            <section className="space-y-3">
              <TitreSection titre="Passées" detail={`${nbPassees} session${nbPassees > 1 ? 's' : ''}`} />
              {passees.map((g) => (
                <div key={g.mois} className="space-y-3">
                  <TitreMois mois={g.mois} />
                  <Rendu vue={vue} items={g.items} recherche={filtres.recherche} />
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Squelette() {
  return (
    <div className="space-y-5">
      <div className="h-11 animate-pulse rounded-xl bg-paper" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-52 animate-pulse rounded-2xl bg-paper" />
        ))}
      </div>
    </div>
  )
}

function BandeauSession({ b, autres }: { b: Booking; autres: { n: number; voir: () => void } }) {
  const quand = longDate(b.startsAt) ?? 'Date à confirmer'
  const chef = b.chef?.displayName
  if (aRegler(b)) {
    const heures = heuresRestantes(echeance(b))
    const reste = euros(b.amountAfterTax) ?? euros(b.amountTtc)
    return (
      <BandeauAFaire
        Icon={CreditCard}
        titre="Une session attend votre règlement"
        action={{
          label: 'Régler cette session',
          href: `/espace-client/commandes/${b.id}/paiement`,
          onClick: () => track('session_regler', { depuis: 'bandeau' }),
        }}
        autres={autres}
      >
        <strong className="font-semibold cap-first text-navy">{quand}</strong>
        {chef ? ` avec ${chef}` : ''}
        {reste ? (
          <>
            {' · '}
            <strong className="font-semibold text-navy">{reste}</strong> après crédit d’impôt
          </>
        ) : null}
        . C’est le paiement qui confirme : le créneau n’est tenu que 72 h
        {heures != null ? (
          <>
            , encore <strong className="font-semibold text-navy">{heures} h</strong>
          </>
        ) : null}
        .
      </BandeauAFaire>
    )
  }
  if (propositionARepondre(b)) {
    return (
      <BandeauAFaire
        Icon={CalendarClock}
        titre={`${chef ?? 'Votre batch cooker'} vous propose une session`}
        action={{ label: 'Voir la proposition', href: `/espace-client/commandes/${b.id}` }}
        autres={autres}
      >
        <strong className="font-semibold cap-first text-navy">{quand}</strong>
        {b.serviceOffer?.name ? `, formule ${b.serviceOffer.name}` : ''}. Elle attend votre
        réponse : le créneau est tenu jusqu’au{' '}
        <strong className="font-semibold text-navy">{longDate(b.proposal?.acceptBy)}</strong>, et
        se règle après la séance.
      </BandeauAFaire>
    )
  }
  const carte = carteAEnregistrer(b)
  return (
    <BandeauAFaire
      Icon={carte ? CreditCard : CalendarClock}
      titre={carte ? 'Une carte reste à enregistrer' : `${chef ?? 'Votre batch cooker'} propose un report`}
      action={{ label: carte ? 'Enregistrer la carte' : 'Répondre', href: `/espace-client/commandes/${b.id}` }}
      autres={autres}
    >
      {carte ? (
        <>
          Pour la session du <strong className="font-semibold text-navy">{quand}</strong>
          {chef ? ` avec ${chef}` : ''} : sans carte, la demande ne part pas au batch cooker.
        </>
      ) : (
        <>
          La session du <strong className="font-semibold text-navy">{quand}</strong> passerait au{' '}
          <strong className="font-semibold text-navy">{longDate(b.reschedule?.to) ?? 'nouveau créneau'}</strong>.
        </>
      )}
    </BandeauAFaire>
  )
}

function Rendu({ vue, items, recherche }: { vue: 'cartes' | 'liste'; items: Booking[]; recherche: string }) {
  if (vue === 'liste') return <Liste items={items} recherche={recherche} />
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {items.map((b, i) => (
        <OrderCard key={b.id} booking={b} index={i} recherche={recherche} />
      ))}
    </div>
  )
}

/** Ce que la carte dit du prix : une annulée non payée n'a rien à régler. */
function Montant({ b, compact }: { b: Booking; compact?: boolean }) {
  const ttc = euros(b.amountTtc ?? b.priceCents)
  const reste = euros(b.amountAfterTax)
  const annulee = b.status === 'cancelled' || Boolean(b.withdrawnAt)
  if (annulee && !(b.paidCents && b.paidCents > 0)) {
    return <p className="text-sm text-ink-soft">Rien à régler</p>
  }
  if (!ttc && !reste) return <p className="text-sm text-ink-soft">Montant non communiqué</p>
  if (compact) {
    return (
      <span className="font-display text-[15px] font-bold tabular-nums text-navy">{reste ?? ttc}</span>
    )
  }
  return <Prix apresCredit={reste} total={ttc} />
}

function Statut({ b }: { b: Booking }) {
  return (
    <span className={cn('status shrink-0', b.withdrawnAt ? 'status-bad' : bookingStatusTone(b.status))}>
      {etiquette(b)}
    </span>
  )
}

function Actions({ b, compact }: { b: Booking; compact?: boolean }) {
  const recommander = ['delivered', 'completed'].includes(b.status) ? recommanderHref(b) : null
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {!compact && (
        <Link href={`/espace-client/commandes/${b.id}`} className="btn btn-ghost">
          Détail
        </Link>
      )}
      {/* Contour seulement : le bouton plein de la vue est celui du bandeau. */}
      {aRegler(b) && (
        <Link
          href={`/espace-client/commandes/${b.id}/paiement`}
          onClick={() => track('session_regler', { depuis: compact ? 'liste' : 'carte' })}
          className="btn btn-outline"
        >
          Régler
          <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
        </Link>
      )}
      {recommander && !compact && (
        <Link
          href={recommander}
          onClick={() => track('session_recommander', { plats: b.meals?.length ?? 0 })}
          className="btn btn-outline"
          title="Même batch cooker, mêmes plats"
        >
          Recommander
        </Link>
      )}
    </div>
  )
}

function OrderCard({ booking: b, index, recherche }: { booking: Booking; index: number; recherche: string }) {
  const plats = bookingMealNames(b)
  const ouverte = isBookingOpen(b)

  return (
    <motion.div
      // slow-out : la carte se pose en 240 ms, décalée de 40 ms par rang
      {...fadeUp(Math.min(index * 0.04, 0.16))}
      className={cn(
        'panel flex flex-col p-5 transition-colors hover:border-[var(--line-strong)]',
        aRegler(b) && 'ring-2 ring-amber',
        !ouverte && 'bg-[#FDFDFE]',
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          {b.reference && (
            <p className="font-mono text-xs text-ink-soft">
              <Surligne texte={b.reference} recherche={recherche} />
            </p>
          )}
          <p className="mt-0.5 font-display text-lg font-bold cap-first text-navy">
            {longDate(b.startsAt) ?? 'Date à confirmer'}
          </p>
        </div>
        <Statut b={b} />
      </div>

      {/* L'alerte allergies ne sert qu'avant la session. */}
      {ouverte && b.allergyCheck === 'unverified' && (
        <div className="mb-3">
          <AllergyBadge check={b.allergyCheck} reasons={b.allergyCheckReasons} />
        </div>
      )}

      {/* Les icônes repèrent, elles ne décorent pas : l'ambre reste au prix et au bouton. */}
      <ul className="mb-4 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm tabular-nums text-ink-mid sm:grid-cols-2">
        {slot(b) && (
          <Info Icon={Clock}>{slot(b)}</Info>
        )}
        {b.chef?.displayName && (
          <Info Icon={ChefHat}>
            <Surligne texte={b.chef.displayName} recherche={recherche} />
          </Info>
        )}
        <Info Icon={UtensilsCrossed}>
          {plats.length > 0 ? `${plats.length} plat${plats.length > 1 ? 's' : ''}` : 'Plats à définir'}
          {(b.persons ?? 0) > 0 && ` · pour ${b.persons} personne${(b.persons ?? 0) > 1 ? 's' : ''}`}
        </Info>
        {b.city && (
          <Info Icon={MapPin}>
            <Surligne texte={b.city} recherche={recherche} />
          </Info>
        )}
      </ul>

      {ouverte && plats.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {plats.slice(0, 4).map((nom) => (
            <span key={nom} className="rounded-lg bg-cream-soft px-2.5 py-1 text-xs text-navy">
              <Surligne texte={nom} recherche={recherche} />
            </span>
          ))}
          {plats.length > 4 && (
            <span className="rounded-lg bg-cream-soft px-2.5 py-1 text-xs tabular-nums text-ink-soft">
              +{plats.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Le pied se cale en bas : deux cartes côte à côte alignent leurs prix. */}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-[var(--line)] pt-4">
        <Montant b={b} />
        <Actions b={b} />
      </div>
    </motion.div>
  )
}

function Info({ Icon, children }: { Icon: typeof Clock; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
      <span className="truncate">{children}</span>
    </li>
  )
}

/** Une ligne par session : un tableau sur ordinateur, des lignes compactes sur téléphone. */
function Liste({ items, recherche }: { items: Booking[]; recherche: string }) {
  const court = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString('fr-FR', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: 'Europe/Paris',
        })
      : 'À confirmer'
  return (
    <ul className="panel divide-y divide-[var(--line)] overflow-hidden">
      {items.map((b) => {
        const plats = bookingMealNames(b)
        return (
          <li
            key={b.id}
            className={cn(
              'relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-cream-soft md:grid-cols-[7rem_8.5rem_minmax(0,1fr)_7rem_6.5rem_12.5rem_7.5rem] lg:px-5',
              aRegler(b) && 'bg-[#FFFBF2] shadow-[inset_3px_0_0_var(--amber)]',
            )}
          >
            <div className="min-w-0">
              {/* Toute la ligne ouvre le détail ; les boutons restent au-dessus. */}
              <Link
                href={`/espace-client/commandes/${b.id}`}
                className="font-display text-[15px] font-bold cap-first text-navy after:absolute after:inset-0"
              >
                {court(b.startsAt)}
              </Link>
              <p className="text-xs tabular-nums text-ink-soft">{slot(b)}</p>
            </div>
            <p className="hidden font-mono text-xs text-ink-soft md:block">
              {b.reference && <Surligne texte={b.reference} recherche={recherche} />}
            </p>
            <div className="col-span-2 min-w-0 text-sm text-ink-mid md:col-span-1">
              <p className="truncate">
                {b.chef?.displayName ? <Surligne texte={b.chef.displayName} recherche={recherche} /> : '—'}
                {b.city && (
                  <span className="text-ink-soft md:hidden">
                    {' · '}
                    <Surligne texte={b.city} recherche={recherche} />
                  </span>
                )}
              </p>
              {b.city && (
                <p className="hidden truncate text-xs text-ink-soft md:block">
                  <Surligne texte={b.city} recherche={recherche} />
                </p>
              )}
            </div>
            <p className="hidden text-sm text-ink-mid md:block">
              {plats.length} plat{plats.length > 1 ? 's' : ''}
              {(b.persons ?? 0) > 0 && ` · ${b.persons} pers.`}
            </p>
            <div className="hidden text-right md:block">
              <Montant b={b} compact />
            </div>
            <div className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto">
              <Statut b={b} />
            </div>
            <div className="relative hidden justify-end md:flex">
              <Actions b={b} compact />
            </div>
            <div className="col-span-2 flex items-center justify-between md:hidden">
              <Montant b={b} compact />
              <div className="relative">
                <Actions b={b} compact />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
