'use client'

import OptionalBadge from '@/components/shared/OptionalBadge'
import { Suspense, useId, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Camera,
  Check,
  ClipboardList,
  Clock,
  Download,
  FileText,
  History,
  Info,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Trash2,
  UserRound,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import ApprovalGate from '@/components/chef/ApprovalGate'
import DocDialog from '@/components/chef/documents/DocDialog'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import DatePicker from '@/components/shared/DatePicker'
import TimeField, { SlotPicker } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { atTime, dayKey, durationLabel } from '@/lib/time'
import { useOwnSlots } from '@/lib/api/agenda'
import {
  aisleLabel,
  displayQuantity,
  REHEAT_MODES,
  TO_TASTE,
  reheatingLine,
  storageLine,
} from '@/lib/recipe-fields'
import {
  refLabel,
  useAisles,
  useAllergens,
  useDiets,
  useReheatModes,
  useStepTypes,
  useUnits,
} from '@/lib/api/referentials'
import { countryLabel } from '@/lib/chef/countries'
import {
  bookingPortions,
  bookingLabel,
  bookingStatusText,
  PAYMENT_METHOD_LABEL,
  useAnswerRequest,
  bookingStatusTone,
  checkPhoto,
  euros,
  hour,
  isBookingOpen,
  longDate,
  nextTransition,
  photoMessage,
  slot,
  useAddBookingPhoto,
  useAdvanceBooking,
  useAnswerReschedule,
  useAllChefBookings,
  useChefBooking,
  DISH_NOTES_OPEN,
  useSaveDishNotes,
  useMissionRecipeSheet,
  useMissionShoppingList,
  useProposeReschedule,
  useRemoveBookingPhoto,
  useRepinMissionRecipes,
  useResetMissionShoppingList,
  useReplyShoppingComments,
  useSaveMissionShoppingList,
  useSendMissionShoppingList,
  useFinalizeMissionShoppingList,
  useSetDishPortions,
  type Booking,
  type BookingStatus,
  type MissionLine,
  type MissionShoppingList,
  type ShoppingListStatus,
} from '@/lib/api/bookings'
import {
  A_FAIRE,
  correspond,
  jourComplet,
  sections,
  useFiltresListe,
  useOptions,
  type StatutConnu,
} from '@/lib/sessions/liste'
import { BarreSessions, ResumeFiltres, TitreMois, TitreSection } from '@/components/sessions/BarreSessions'
import { BandeauAFaire } from '@/components/sessions/BandeauAFaire'
import { aAccepter, reportARepondre } from '@/lib/sessions/chef'
import { Surligne } from '@/components/sessions/Surligne'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { useVue, type Vue } from '@/lib/chef/vue'
import { personnesLabel } from '@/lib/offres/supplements'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { ApiError } from '@/lib/api/client'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { PaymentInvoiceList } from '@/components/shared/PaymentInvoiceList'
import { AllergyBadge, AllergyConflicts } from '@/components/shared/AllergyStatus'
import { useDishes, useIngredientSearch } from '@/lib/api/chef-catalog'
import EatBeforeCard from '@/components/chef/prestation/EatBeforeCard'
import GroceriesDone from '@/components/chef/prestation/GroceriesDone'
import GroceriesChef from '@/components/chef/prestation/GroceriesChef'
import { useGroceries } from '@/lib/api/groceries'
import { listeEnTexte, telechargerTexte } from '@/lib/courses/export'

/* ─────────────────────────────────────────────────────────────────────────────
   Prestations.

   Depuis le 16/10, `/chef/bookings` est la vue du batch cooker — distincte de
   celle du client — et elle porte enfin ce que lui seul doit voir : sa part
   nette, la commission, l'adresse de la session, et ce que le client ne peut
   pas manger.

   Le cycle de vie est à lui :

     confirmed ──> shopping ──> cooking ──> delivered ──> completed
                                  │
                            (arrivedAt)

   `cooking` **est** le pointage d'arrivée : l'API enregistre l'heure, et
   n'accepte la transition qu'à partir de deux heures avant le début. C'est
   elle qui fait foi en cas de litige — raison pour laquelle ce bouton
   n'existait pas tant qu'il n'écrivait nulle part.

   Les outils de la prestation (liste de courses, fiches recettes) sont
   inchangés : ils vivent sur `/chef-missions/{id}/…`.
   ───────────────────────────────────────────────────────────────────────────── */

/** L'étiquette lue sur la carte : c'est elle que le menu Statut filtre. */
const etiquette = (m: Booking) =>
  reportARepondre(m) ? 'Report à répondre' : bookingLabel(m, 'chef')


const DEUX_JOURS = 48 * 3600 * 1000

/**
 * Une étape à pointer bientôt : la prestation est en cours, ou réalisée et pas
 * clôturée, ou commence dans les 48 h. Plus tôt, il n'y a rien à faire encore.
 */
const etapeProche = (m: Booking) =>
  nextTransition(m) !== null &&
  (m.status !== 'confirmed' || new Date(m.startsAt).getTime() - Date.now() < DEUX_JOURS)

/** Ce qui attend un geste du batch cooker. */
const aFaire = (m: Booking) => aAccepter(m) || reportARepondre(m) || etapeProche(m)

const CATALOGUE: StatutConnu[] = [
  { label: 'À accepter', groupe: 'faire', toujours: true },
  { label: 'Report à répondre', groupe: 'faire' },
  { label: 'Carte à enregistrer', groupe: 'cours' },
  { label: 'À régler', groupe: 'cours' },
  { label: 'Confirmée', groupe: 'cours', toujours: true },
  { label: 'Courses en cours', groupe: 'cours', toujours: true },
  { label: 'En cuisine', groupe: 'cours' },
  { label: 'Réalisée', groupe: 'historique', toujours: true },
  { label: 'Terminée', groupe: 'historique', toujours: true },
  { label: 'Annulée', groupe: 'historique', toujours: true },
  { label: 'Refusée', groupe: 'historique' },
  { label: 'Sans réponse', groupe: 'historique' },
  { label: 'En litige', groupe: 'historique', toujours: true },
]

const montant = (m: Booking) => m.netCents ?? 0

const textesCherches = (m: Booking) => [
  m.client?.name,
  m.city,
  m.reference,
  etiquette(m),
  jourComplet(m.startsAt),
  ...(m.meals ?? []).map((x) => x.name),
]

/** Une annulée sans rien d'encaissé ne rapporte rien : on le dit plutôt que d'afficher un net. */
const nonRemuneree = (m: Booking) => m.status === 'cancelled' && !(m.collectedNetCents && m.collectedNetCents > 0)

const temps = (iso?: string | null) => (iso ? new Date(iso).getTime() : Infinity)

export default function ChefMissionsPage() {
  return (
    <Suspense fallback={null}>
      <Prestations />
    </Suspense>
  )
}

/*
 * Le détail a sa propre adresse (`?prestation=<id>`, refonte du 01/12) : le
 * bouton retour du navigateur revient à la liste, filtres compris.
 */
function Prestations() {
  const router = useRouter()
  const params = useSearchParams()
  const openId = params.get('prestation')
  const ouvrir = (id: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('prestation', id)
    router.push(`${url.pathname}${url.search}`, { scroll: true })
  }
  const fermer = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete('prestation')
    router.push(`${url.pathname}${url.search}`, { scroll: false })
  }

  if (openId) return <MissionDetail id={openId} onBack={fermer} />
  return <ListePrestations ouvrir={ouvrir} />
}

function ListePrestations({ ouvrir }: { ouvrir: (id: string) => void }) {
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

        {query.isError ? (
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

const quandCourt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Paris',
      })
    : null

/** Ce qu'il reste avant une limite, en heures puis en jours. */
function resteAvant(iso?: string | null): string | null {
  if (!iso) return null
  const h = Math.floor((new Date(iso).getTime() - Date.now()) / 3600_000)
  if (h < 0) return null
  return h < 48 ? `encore ${h} h` : `encore ${Math.floor(h / 24)} jours`
}

/** La prochaine chose à faire sur cette prestation, en une phrase ; `null` s'il n'y en a pas. */
function prochaineEtape(m: Booking): { texte: string; urgent: boolean } | null {
  if (aAccepter(m)) {
    const limite = quandCourt(m.request?.acceptBy)
    return { texte: limite ? `À accepter avant le ${limite}` : 'À accepter', urgent: true }
  }
  if (reportARepondre(m)) return { texte: 'Accepter ou refuser le report', urgent: true }
  if (m.reschedule?.status === 'pending') return { texte: 'Un report attend la réponse du client', urgent: false }
  const suite = nextTransition(m)
  if (!suite) return null
  return { texte: `Prochaine étape : ${suite.label.toLowerCase()}`, urgent: etapeProche(m) }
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
        {portions > 0 ? ` · ${portions} portions` : ''}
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

function NetPrestation({ m, compact }: { m: Booking; compact?: boolean }) {
  if (nonRemuneree(m)) return <p className={cn('whitespace-nowrap text-sm text-ink-soft', compact && 'text-right')}>Non rémunérée</p>
  const net = euros(m.netCents)
  if (!net) return null
  return (
    <div className="text-right">
      <p
        className={cn(
          'font-display font-bold tabular-nums text-navy',
          compact ? 'text-[15px]' : 'text-xl',
        )}
      >
        {net}
      </p>
      {!compact && (
        <p className="text-[11px] text-ink-soft">{m.commissionEstimated ? 'net estimé' : 'net perçu'}</p>
      )}
    </div>
  )
}

function MissionCard({
  mission: m,
  onOpen,
  recherche,
}: {
  mission: Booking
  onOpen: () => void
  recherche: string
}) {
  const portions = bookingPortions(m)
  const plats = (m.meals ?? []).map((x) => x.name).filter(Boolean) as string[]
  const etape = prochaineEtape(m)
  const ouverte = isBookingOpen(m)

  return (
    <Card className={cn('flex flex-col', aAccepter(m) && 'ring-2 ring-amber', !ouverte && 'bg-[#FDFDFE]')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {m.reference && (
            <p className="font-mono text-xs text-ink-soft">
              <Surligne texte={m.reference} recherche={recherche} />
            </p>
          )}
          <p className="mt-0.5 font-display text-lg font-bold text-navy">
            <Surligne texte={m.client?.name ?? 'Client'} recherche={recherche} />
          </p>
          <p className="text-sm cap-first text-ink-mid">
            {longDate(m.startsAt) ?? 'Date à confirmer'}
            {slot(m) ? ` · ${slot(m)}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className={`status ${reportARepondre(m) ? 'status-warn' : bookingStatusTone(m.status)}`}>
            {etiquette(m)}
          </span>
          <NetPrestation m={m} />
        </div>
      </div>

      <p className="mt-2 inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-mid">
        {m.city && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-ink-soft" aria-hidden />
            <Surligne texte={m.city} recherche={recherche} />
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <UtensilsCrossed className="h-4 w-4 text-ink-soft" aria-hidden />
          {plats.length} plat{plats.length > 1 ? 's' : ''}
          {portions > 0 ? ` · ${portions} portions` : ''}
        </span>
      </p>

      {ouverte && plats.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {plats.map((nom) => (
            <span key={nom} className="rounded-full bg-cream-soft px-2.5 py-1 text-xs text-navy">
              <Surligne texte={nom} recherche={recherche} />
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(31,42,55,0.08)] pt-3">
        <p className={cn('text-[13px]', etape?.urgent ? 'font-semibold text-amber-ink' : 'text-ink-soft')}>
          {etape?.texte ?? ' '}
        </p>
        <div className="flex items-center gap-1.5">
          <button onClick={onOpen} className="btn btn-ghost px-4 py-2 text-xs">
            Ouvrir
          </button>
          {(aAccepter(m) || reportARepondre(m)) && (
            <button
              onClick={() => {
                track('prestation_repondre', { depuis: 'carte', motif: aAccepter(m) ? 'demande' : 'report' })
                onOpen()
              }}
              className="btn btn-outline px-4 py-2 text-xs"
            >
              Répondre
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}

/** La même prestation en une ligne : un tableau sur ordinateur, compacte sur téléphone. */
function MissionRow({
  mission: m,
  onOpen,
  recherche,
}: {
  mission: Booking
  onOpen: () => void
  recherche: string
}) {
  const plats = (m.meals ?? []).map((x) => x.name).filter(Boolean)
  const portions = bookingPortions(m)
  const client = m.client?.name ?? 'Client'
  const etape = prochaineEtape(m)
  const court = m.startsAt
    ? new Date(m.startsAt).toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'Europe/Paris',
      })
    : 'À confirmer'

  return (
    <li
      className={cn(
        'relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-cream-soft md:grid-cols-[7.5rem_minmax(0,1fr)_9rem_7.5rem_7.5rem_10.5rem_minmax(10rem,1fr)] lg:px-5',
        aAccepter(m) && 'bg-[#FFFBF2] shadow-[inset_3px_0_0_var(--amber)]',
      )}
    >
      <div className="min-w-0">
        {/* Toute la ligne ouvre la prestation. */}
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ouvrir la prestation de ${client}`}
          className="text-left font-display text-[15px] font-bold cap-first text-navy after:absolute after:inset-0"
        >
          {court}
        </button>
        <p className="text-xs tabular-nums text-ink-soft">{slot(m)}</p>
      </div>
      <div className="col-span-2 min-w-0 text-sm text-ink-mid md:col-span-1">
        <p className="truncate font-semibold text-navy md:font-normal md:text-ink-mid">
          <Surligne texte={client} recherche={recherche} />
          {m.city && (
            <span className="font-normal text-ink-soft md:hidden">
              {' · '}
              <Surligne texte={m.city} recherche={recherche} />
            </span>
          )}
        </p>
        {m.city && (
          <p className="hidden truncate text-xs text-ink-soft md:block">
            <Surligne texte={m.city} recherche={recherche} />
          </p>
        )}
      </div>
      <p className="hidden font-mono text-xs text-ink-soft md:block">
        {m.reference && <Surligne texte={m.reference} recherche={recherche} />}
      </p>
      <p className="hidden text-sm text-ink-mid md:block">
        {plats.length} plat{plats.length > 1 ? 's' : ''}
        {portions > 0 ? ` · ${portions} port.` : ''}
      </p>
      <div className="hidden md:block">
        <NetPrestation m={m} compact />
      </div>
      <div className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto">
        <span className={`status ${reportARepondre(m) ? 'status-warn' : bookingStatusTone(m.status)}`}>
          {etiquette(m)}
        </span>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1">
        <p className={cn('text-[13px] cap-first', etape?.urgent ? 'font-semibold text-amber-ink' : 'text-ink-soft')}>
          {etape?.texte.replace(/^Prochaine étape : /, '') ?? '—'}
        </p>
        <div className="md:hidden">
          <NetPrestation m={m} compact />
        </div>
      </div>
    </li>
  )
}

// ── Le détail ───────────────────────────────────────────────────────────────

function MissionDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const toast = useToast()
  const query = useChefBooking(id)
  const avancer = useAdvanceBooking()
  const proposer = useProposeReschedule('chef')
  const repondre = useAnswerReschedule('chef')
  const diets = useDiets()
  const allergens = useAllergens()

  const [fiche, setFiche] = useState<{ dishId: string; nom: string } | null>(null)
  const [courses, setCourses] = useState(false)
  const [aAvancer, setAAvancer] = useState<ReturnType<typeof nextTransition>>(null)

  if (query.isPending) {
    return (
      <ChefPage title="Prestation">
        <SkeletonGroup className="space-y-5">
          <SkeletonCard className="rounded-2xl p-5 lg:p-6">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="mt-2 h-5 w-1/2" />
          </SkeletonCard>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <SkeletonCard className="h-64 rounded-2xl p-5 lg:p-6" />
            <SkeletonCard className="h-64 rounded-2xl p-5 lg:p-6" />
          </div>
        </SkeletonGroup>
      </ChefPage>
    )
  }

  if (query.isError || !query.data) {
    return (
      <ChefPage title="Prestation introuvable">
        <Card>
          <p className="text-sm leading-relaxed text-ink-mid">
            Cette prestation n’existe plus, ou elle ne vous est pas confiée.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => query.refetch()} className="btn btn-outline text-xs">
              <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
            </button>
            <button onClick={onBack} className="btn btn-primary text-xs">
              Toutes les prestations
            </button>
          </div>
        </Card>
      </ChefPage>
    )
  }

  const m = query.data
  const portions = bookingPortions(m)
  const net = euros(m.netCents)
  const commission = euros(m.commissionCents)
  const ttc = euros(m.amountTtc ?? m.priceCents)
  const suite = nextTransition(m)

  /** Un report proposé par le client attend notre réponse. */
  const report =
    m.reschedule?.status === 'pending' && m.reschedule.proposedBy === 'client'
      ? m.reschedule
      : null
  /** Celui qu'on a proposé soi-même, et qui attend le client. */
  const enAttente =
    m.reschedule?.status === 'pending' && m.reschedule.proposedBy === 'chef'
      ? m.reschedule
      : null

  return (
    <ChefPage
      title={m.client?.name ?? 'Prestation'}
      subtitle={m.reference ? `Prestation n° ${m.reference}` : undefined}
    >
      <div className="space-y-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-ink-mid hover:text-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Toutes les prestations
        </button>

        {m.request?.state === 'awaiting_chef' && <RequestAnswer booking={m} />}

        {/* ── Un report attend une réponse ──────────────────────────────── */}
        {report && (
          <Card className="!border-amber/40 !bg-amber-soft/50">
            <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
              Le client propose un autre horaire
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mid">
              Au lieu du {longDate(report.from)} à {hour(report.from)}, il propose le{' '}
              <strong className="font-semibold text-navy">
                {longDate(report.to)} à {hour(report.to)}
              </strong>
              . La durée et le prix ne changent pas.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() =>
                  repondre.mutate(
                    { id: m.id, decision: 'accepted' },
                    {
                      onSuccess: () => toast.success('Nouvel horaire accepté'),
                      onError: () => toast.error('La réponse n’a pas été enregistrée'),
                    },
                  )
                }
                disabled={repondre.isPending}
                className="btn btn-primary text-xs"
              >
                Accepter
              </button>
              <button
                onClick={() =>
                  repondre.mutate(
                    { id: m.id, decision: 'declined' },
                    {
                      onSuccess: () =>
                        toast.info('Horaire refusé', 'La prestation garde son heure.'),
                      onError: () => toast.error('La réponse n’a pas été enregistrée'),
                    },
                  )
                }
                disabled={repondre.isPending}
                className="btn btn-outline text-xs"
              >
                Garder l’horaire prévu
              </button>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            {/* ── Les repères ─────────────────────────────────────────── */}
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className={`status ${bookingStatusTone(m.status)}`}>
                    {bookingLabel(m, 'chef')}
                  </span>
                  <p className="mt-2 font-display text-xl font-bold cap-first text-navy">
                    {longDate(m.startsAt) ?? 'Date à confirmer'}
                  </p>
                  <p className="text-sm text-ink-mid">{slot(m) ?? 'Horaire à confirmer'}</p>
                </div>
                {net && (
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wide text-ink-soft">
                      {m.commissionEstimated ? 'Net estimé' : 'Net perçu'}
                    </p>
                    <p className="font-display text-2xl font-bold text-navy">{net}</p>
                    {ttc && commission && (
                      <p className="text-xs text-ink-soft">
                        Client {ttc} · commission {commission}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[rgba(31,42,55,0.08)] pt-4 sm:grid-cols-2">
                <Info2
                  icon={<MapPin className="h-4 w-4" />}
                  label="Adresse"
                  value={
                    m.addressLine
                      ? `${m.addressLine}${m.city ? `, ${m.city}` : ''}`
                      : (m.city ?? 'Non communiquée')
                  }
                />
                {m.persons != null && (
                  <Info2
                    icon={<Users className="h-4 w-4" />}
                    label="Personnes"
                    value={`${personnesLabel(m.persons)}${
                      m.extraPersonsCents ? ` · supplément ${euros(m.extraPersonsCents)}` : ''
                    }`}
                  />
                )}
                <Info2
                  icon={<UtensilsCrossed className="h-4 w-4" />}
                  label="Portions"
                  value={
                    portions > 0
                      ? `${portions} portions en tout${
                          m.extraPortionsCents ? ` · supplément ${euros(m.extraPortionsCents)}` : ''
                        }`
                      : 'Non précisé'
                  }
                />
                <Info2
                  icon={<ClipboardList className="h-4 w-4" />}
                  label="Courses"
                  value={
                    m.shoppingByClient
                      ? 'Faites par le client'
                      : m.shoppingFeeCents
                        ? `À votre charge · forfait ${euros(m.shoppingFeeCents)}`
                        : 'À votre charge'
                  }
                />
                <Info2
                  icon={<Clock className="h-4 w-4" />}
                  label="Arrivée"
                  value={
                    m.arrivedAt ? `Pointée à ${hour(m.arrivedAt)}` : 'Pas encore pointée'
                  }
                />
              </dl>

              {m.commissionEstimated && net && (
                <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-ink-soft">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  Ce net est une estimation tant que la prestation n’est pas
                  entièrement payée : la commission se fixe au paiement.
                </p>
              )}
            </Card>

            {/* ── Consignes et allergies ─────────────────────────────── */}
            {(m.notes ||
              m.allergyCheck ||
              (m.allergies?.length ?? 0) > 0 ||
              (m.diets?.length ?? 0) > 0) && (
                <Card title="Ce qu’il faut savoir">
                  {m.allergyCheck && (
                    <p className="mb-3">
                      <AllergyBadge check={m.allergyCheck} reasons={m.allergyCheckReasons} />
                    </p>
                  )}
                  {m.notes ? (
                    <p className="rounded-xl bg-cream-soft px-4 py-3 text-sm leading-relaxed text-ink">
                      {m.notes}
                    </p>
                  ) : (
                    <p className="text-sm text-ink-soft">Aucune consigne particulière.</p>
                  )}
                  {((m.allergies?.length ?? 0) > 0 || (m.diets?.length ?? 0) > 0) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(m.allergies ?? []).map((a) => (
                        <span
                          key={a}
                          className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[12px] font-semibold text-red-700"
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden />
                          {refLabel(allergens, a)}
                        </span>
                      ))}
                      {(m.diets ?? []).map((d) => (
                        <span
                          key={d}
                          className="rounded-full bg-mint/50 px-3 py-1 text-[12px] text-mint-ink"
                        >
                          {refLabel(diets, d)}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">
                    Lues au moment où vous ouvrez cette fiche : le client peut les
                    changer dans son profil.
                  </p>
                </Card>
              )}

            {(m.allergyConflicts?.length ?? 0) > 0 && <ChefConflicts booking={m} />}

            {/* ── Les plats ───────────────────────────────────────────── */}
            <Card
              title="Plats de la prestation"
              action={
                m.menuFrozen ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy/10 px-2.5 py-1 text-[11px] font-semibold text-navy">
                    Menu figé
                    <InfoPopover label="Pourquoi le menu est-il figé ?">
                      À 3 jours de la prestation, le menu est figé : les plats ne changent
                      plus, sauf un plat à remplacer pour une allergie du client.
                    </InfoPopover>
                  </span>
                ) : undefined
              }
            >
              {(m.meals?.length ?? 0) === 0 ? (
                <Empty text="Aucun plat rattaché à cette prestation." />
              ) : (
                <ul className="divide-y divide-[rgba(31,42,55,0.07)]">
                  {m.meals!.map((bm) => (
                    <li key={bm.mealId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-navy">
                          {bm.name ?? 'Plat retiré du catalogue'}
                        </span>
                        <span className="block text-xs text-ink-soft">
                          {bm.portions} portion{bm.portions > 1 ? 's' : ''}
                          {bm.recipeVersion != null && ` · recette v${bm.recipeVersion}`}
                          {bm.recipeVersion != null && (
                            <InfoPopover label="Qu’est-ce que la version figée ?">
                              Le client a validé cette version. Elle reste figée pour sa
                              prestation ; vos modifications créent une nouvelle version.
                            </InfoPopover>
                          )}
                        </span>
                      </span>
                      <button
                        onClick={() =>
                          setFiche({ dishId: bm.mealId, nom: bm.name ?? 'ce plat' })
                        }
                        className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-amber-ink hover:bg-amber-soft/40"
                      >
                        Fiche recette
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* ── Les dates « à manger avant » (lot 3) ─────────────────── */}
            {(m.meals?.length ?? 0) > 0 && <EatBeforeCard booking={m} />}

            {/* ── La liste de courses ─────────────────────────────────── */}
            <ShoppingCard
              missionId={m.id}
              groceriesOpen={
                m.status === 'confirmed' || m.status === 'shopping' || m.status === 'cooking'
              }
              onOpenFull={() => setCourses(true)}
            />

            {/* ── Les photos ─────────────────────────────────────────── */}
            {(m.status === 'cooking' ||
              m.status === 'delivered' ||
              m.status === 'completed' ||
              (m.photos?.length ?? 0) > 0) && <PhotosCard booking={m} />}
          </div>

          {/* ── Colonne latérale ─────────────────────────────────────── */}
          <aside className="space-y-5">
            {/* L'étape suivante, un seul geste à la fois. */}
            {suite && (
              <Card>
                <p className="text-sm font-semibold text-navy">Faire avancer</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">{suite.hint}</p>
                <button
                  onClick={() => setAAvancer(suite)}
                  disabled={avancer.isPending}
                  className="btn btn-primary mt-3 w-full justify-center text-sm"
                >
                  {avancer.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  {suite.label}
                </button>
              </Card>
            )}

            <Card title="Documents">
              <ul className="space-y-2">
                <DocRow
                  icon={<ClipboardList className="h-4 w-4" />}
                  label="Liste de courses"
                  detail="Calculée depuis vos recettes · modifiable"
                  onClick={() => setCourses(true)}
                />
                {(m.meals ?? []).map((bm) => (
                  <DocRow
                    key={bm.mealId}
                    icon={<FileText className="h-4 w-4" />}
                    label={`Fiche — ${bm.name ?? 'plat'}`}
                    detail={`${bm.portions} portions`}
                    onClick={() => setFiche({ dishId: bm.mealId, nom: bm.name ?? 'ce plat' })}
                  />
                ))}
              </ul>
              <div className="mt-3 empty:hidden">
                <PaymentInvoiceList side="chef" bookingId={m.id} heading="Factures" />
              </div>
            </Card>

            {/* Déplacer la prestation */}
            {(m.status === 'confirmed' || m.status === 'shopping') && !report && (
              <RescheduleCard booking={m} enAttente={enAttente} />
            )}

            <Card title="Le client">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy">
                <UserRound className="h-4 w-4 text-amber-ink" aria-hidden />
                {m.client?.name ?? 'Client'}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
                Son foyer et ses préférences vous sont donnés dans la conversation
                de la prestation — jamais son numéro avant les 48 h qui précèdent.
              </p>
              <Link
                href={`/espace-chef/messagerie?booking=${m.id}`}
                className="btn btn-outline mt-3 w-full justify-center text-xs"
              >
                Ouvrir la messagerie
              </Link>
            </Card>

            {/* Ce qui n'existe toujours pas (le mandat de débours, lui, est en place :
                bloc « Courses » de la prestation). */}
            <Card title="Pas encore disponible">
              <p className="text-[13px] leading-relaxed text-ink-mid">
                La checklist d’hygiène — <strong className="font-semibold text-navy">N/A</strong>
              </p>
              <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">
                Elle attend un cadrage, pas du code : son contenu.
              </p>
            </Card>
          </aside>
        </div>
      </div>

      <RecipeSheetDialog
        missionId={m.id}
        status={m.status}
        dish={fiche}
        reference={m.reference}
        onClose={() => setFiche(null)}
      />

      <DocDialog
        open={courses}
        onOpenChange={(v) => !v && setCourses(false)}
        title="Liste de courses"
        description={
          m.client?.name ? `${m.client.name} · ${portions} portions` : `${portions} portions`
        }
      >
        <div className="p-5 sm:p-6">
          <ShoppingEditor missionId={m.id} />
        </div>
      </DocDialog>

      <ConfirmDialog
        open={aAvancer !== null}
        onClose={() => setAAvancer(null)}
        onConfirm={() =>
          aAvancer &&
          avancer.mutate(
            { id: m.id, status: aAvancer.status },
            {
              onSuccess: (b) => {
                setAAvancer(null)
                toast.success(
                  aAvancer.status === 'cooking'
                    ? `Arrivée pointée à ${hour(b.arrivedAt) ?? 'maintenant'}`
                    : `Prestation passée en « ${bookingStatusText(b.status).toLowerCase()} »`,
                )
              },
              onError: (e) =>
                toast.error(
                  'La prestation n’a pas avancé',
                  apiMessage(e),
                ),
            },
          )
        }
        pending={avancer.isPending}
        title={aAvancer ? `${aAvancer.label} ?` : ''}
        lead={
          aAvancer?.status === 'cooking'
            ? 'L’heure est enregistrée et fait foi en cas de litige. Elle n’est pas modifiable ensuite.'
            : (aAvancer?.hint ?? '')
        }
        detail={
          aAvancer?.status === 'cooking'
            ? 'Possible à partir de deux heures avant le début de la session.'
            : undefined
        }
        confirmLabel={aAvancer?.label ?? 'Continuer'}
      />
    </ChefPage>
  )
}

// ── Déplacer la session ─────────────────────────────────────────────────────

/**
 * Proposer un autre horaire au client.
 *
 * Avant, c'était un `datetime-local` : le batch cooker tapait une date, et
 * découvrait le refus de l'API après l'envoi — journée fermée, créneau déjà
 * pris, moins de 48 h. Ici il choisit dans **ses propres créneaux libres**
 * (`GET /chef/availability/slots`, la même route que voit un client), pour la
 * durée exacte de la prestation. Un horaire qu'on ne peut pas tenir ne
 * s'affiche plus.
 *
 * L'API garde le dernier mot : le délai de 48 h et la disponibilité sont
 * revérifiés à l'envoi, et son message est montré tel quel.
 */
/**
 * Une demande de réservation à accepter ou refuser (CGV 5.2), avant
 * `request.acceptBy`. Accepter conclut le contrat ; refuser annule sans frais.
 * Le client a déjà choisi son moyen et enregistré sa carte.
 */
function RequestAnswer({ booking: m }: { booking: Booking }) {
  const toast = useToast()
  const repondre = useAnswerRequest()
  const [refus, setRefus] = useState(false)
  const [motif, setMotif] = useState('')
  const r = m.request!
  const limite = r.acceptBy ? `${longDate(r.acceptBy)} à ${hour(r.acceptBy)}` : null
  const envoyer = (accept: boolean) =>
    repondre.mutate(
      { id: m.id, accept, reason: motif.trim() || undefined },
      {
        onSuccess: () =>
          accept
            ? toast.success('Demande acceptée', 'La session est confirmée et le client prévenu.')
            : toast.info('Demande refusée', 'Le client est prévenu, rien ne lui est prélevé.'),
        onError: (e) => toast.error('La réponse n’a pas été enregistrée', apiMessage(e)),
      },
    )
  return (
    // Ce qui attend un geste : le même encadré que les bandeaux « à traiter » des espaces.
    <section className="rounded-2xl border border-amber/50 bg-[var(--warn-soft)] p-5 lg:p-6">
      <h2 className="font-display text-lg font-bold text-navy">Nouvelle demande de réservation</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-mid">
        {limite ? `Répondez avant le ${limite}` : 'Répondez dans les 48 heures'} : sans réponse,
        la demande est annulée et le créneau libéré. Le client paie après la session (
        {PAYMENT_METHOD_LABEL[r.paymentMethod]}) ; sa carte est enregistrée.
      </p>
      {refus && (
        <label className="mt-4 block text-sm font-semibold text-navy">
          Un mot pour le client <span className="font-normal text-ink-soft">(facultatif)</span>
          {/* `input` n'existait pas : le champ s'affichait sans style. */}
          <textarea
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            maxLength={500}
            rows={2}
            className="input-base mt-1.5"
          />
        </label>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {!refus ? (
          <>
            <button
              type="button"
              onClick={() => envoyer(true)}
              disabled={repondre.isPending}
              className="btn btn-amber"
            >
              Accepter la demande
            </button>
            <button
              type="button"
              onClick={() => setRefus(true)}
              disabled={repondre.isPending}
              className="btn btn-outline"
            >
              Refuser
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => envoyer(false)}
              disabled={repondre.isPending}
              className="btn btn-navy"
            >
              Confirmer le refus
            </button>
            <button
              type="button"
              onClick={() => setRefus(false)}
              disabled={repondre.isPending}
              className="btn btn-outline"
            >
              Annuler
            </button>
          </>
        )}
      </div>
    </section>
  )
}

function RescheduleCard({
  booking: m,
  enAttente,
}: {
  booking: Booking
  enAttente: NonNullable<Booking['reschedule']> | null
}) {
  const toast = useToast()
  const proposer = useProposeReschedule('chef')
  const repondre = useAnswerReschedule('chef')

  const [jour, setJour] = useState<Date | null>(null)
  const [choisi, setChoisi] = useState<string | null>(null)
  /** Repli quand l'API ne propose rien : l'heure se tape, à vos risques. */
  const [heure, setHeure] = useState('09:00')
  const [manuel, setManuel] = useState(false)

  /* La durée de la prestation, pas une durée au hasard : c'est elle qui
     décide quels créneaux sont assez longs. */
  const duree =
    m.endsAt && m.startsAt
      ? Math.max(
        30,
        Math.round(
          (new Date(m.endsAt).getTime() - new Date(m.startsAt).getTime()) / 60_000,
        ),
      )
      : 180

  const slots = useOwnSlots(
    jour ? dayKey(jour) : undefined,
    jour ? dayKey(new Date(jour.getTime() + 86_400_000)) : undefined,
    duree,
  )

  /* L'API refuse tout mouvement à moins de 48 h : autant ne pas proposer ces
     journées. Le lendemain d'aujourd'hui + 2 jours, pour rester du bon côté. */
  const plancher = new Date()
  plancher.setHours(0, 0, 0, 0)
  plancher.setDate(plancher.getDate() + 2)

  const libres = slots.data?.slots ?? []
  const sansHoraire = slots.data?.scheduled === false
  const horaire = manuel && jour ? atTime(jour, heure).toISOString() : choisi

  if (enAttente) {
    return (
      <Card title="Déplacer la session">
        <p className="text-[13px] leading-relaxed text-ink-mid">
          Vous avez proposé le{' '}
          <strong className="font-semibold text-navy">
            {longDate(enAttente.to)} à {hour(enAttente.to)}
          </strong>
          . Le client n’a pas encore répondu.
        </p>
        <button
          onClick={() =>
            repondre.mutate(
              { id: m.id, decision: 'withdrawn' },
              {
                onSuccess: () => toast.info('Proposition retirée'),
                onError: () => toast.error('Le retrait a échoué'),
              },
            )
          }
          disabled={repondre.isPending}
          className="btn btn-outline mt-3 w-full justify-center text-xs"
        >
          Retirer ma proposition
        </button>
      </Card>
    )
  }

  return (
    <Card title="Déplacer la session">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Vous proposez, le client confirme. Rien ne bouge dans les 48 dernières
        heures — ni l’horaire actuel, ni le nouveau.
      </p>

      <DatePicker
        mode="single"
        selected={jour ?? undefined}
        onSelect={(d) => {
          setJour(d ?? null)
          setChoisi(null)
          setManuel(false)
        }}
        disabled={{ before: plancher }}
        startMonth={plancher}
        className="mx-auto mt-3 w-fit"
      />

      {jour && (
        <div className="mt-3 border-t border-[rgba(31,42,55,0.07)] pt-3">
          <p className="text-[12px] text-ink-soft">
            Créneaux libres de {durationLabel(duree)} le{' '}
            {jour.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
          </p>

          <div className="mt-2">
            {slots.isPending ? (
              <SkeletonGroup className="flex flex-wrap gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-[2.125rem] w-16 rounded-full" />
                ))}
              </SkeletonGroup>
            ) : manuel ? (
              <TimeField
                id="report-heure"
                label="Heure proposée"
                value={heure}
                onChange={setHeure}
                className="w-32"
              />
            ) : (
              <SlotPicker
                slots={libres}
                value={choisi}
                onSelect={setChoisi}
                empty={
                  sansHoraire
                    ? 'Vous n’avez aucun horaire déclaré : aucun créneau ne peut être proposé.'
                    : 'Aucun créneau de cette durée ce jour-là.'
                }
              />
            )}
          </div>

          <button
            onClick={() => {
              setManuel(!manuel)
              setChoisi(null)
            }}
            className="mt-2 text-[12px] font-semibold text-amber-ink hover:underline"
          >
            {manuel
              ? 'Revenir à mes créneaux libres'
              : 'Proposer une autre heure quand même'}
          </button>
        </div>
      )}

      <button
        onClick={() =>
          horaire &&
          proposer.mutate(
            { id: m.id, startsAt: horaire },
            {
              onSuccess: () => {
                setJour(null)
                setChoisi(null)
                setManuel(false)
                toast.success('Proposition envoyée', 'Le client a 48 h pour répondre.')
              },
              onError: (e) =>
                toast.error(
                  'La proposition a été refusée',
                  apiMessage(e),
                ),
            },
          )
        }
        disabled={!horaire || proposer.isPending}
        className="btn btn-outline mt-3 w-full justify-center text-xs disabled:opacity-55"
      >
        {proposer.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
        {horaire
          ? `Proposer le ${new Date(horaire).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
          })} à ${hour(horaire)}`
          : 'Choisissez une date et un créneau'}
      </button>
    </Card>
  )
}

// ── Les photos de la session ────────────────────────────────────────────────

/**
 * Plats dressés, contenants étiquetés, cuisine rendue.
 *
 * Même trio que partout ailleurs, et la même compression avant l'envoi
 * (`optimize-photo.ts`). Elles accompagnent le compte rendu du client.
 */
function PhotosCard({ booking: m }: { booking: Booking }) {
  const toast = useToast()
  const ajouter = useAddBookingPhoto()
  const retirer = useRemoveBookingPhoto()
  const champ = useRef<HTMLInputElement>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<string | null>(null)

  const photos = m.photos ?? []

  function choisir(files: FileList | null) {
    setErreur(null)
    const file = files?.[0]
    if (!file) return
    const probleme = checkPhoto(file)
    if (probleme) {
      setErreur(probleme)
      return
    }
    ajouter.mutate(
      { id: m.id, file },
      {
        onSuccess: () => {
          if (champ.current) champ.current.value = ''
          toast.success('Photo ajoutée')
        },
        onError: (e) => setErreur(photoMessage(e)),
      },
    )
  }

  return (
    <Card
      title="Photos de la prestation"
      action={
        <button
          onClick={() => champ.current?.click()}
          disabled={ajouter.isPending}
          className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white disabled:opacity-55"
        >
          {ajouter.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Camera className="h-3.5 w-3.5" aria-hidden />
          )}
          Ajouter
        </button>
      }
    >
      <input
        ref={champ}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => choisir(e.target.files)}
      />
      <p className="mb-3 text-[13px] leading-relaxed text-ink-mid">
        Plats dressés, contenants étiquetés, cuisine rendue : elles accompagnent
        le compte rendu du client. JPG, PNG ou WebP, 20 Mo au plus.
      </p>

      {erreur && (
        <p role="alert" className="mb-3 text-[13px] text-red-700">
          {erreur}
        </p>
      )}

      {photos.length === 0 ? (
        <button
          onClick={() => champ.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-[1.5px] border-dashed border-[rgba(31,42,55,0.2)] px-4 py-8 text-center transition-colors hover:border-amber hover:bg-amber-soft/20"
        >
          <Camera className="h-5 w-5 text-ink-soft" aria-hidden />
          <span className="text-sm font-semibold text-navy">
            Ajouter vos premières photos
          </span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id} className="group relative overflow-hidden rounded-xl bg-cream-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={p.caption ?? ''}
                className="aspect-[4/3] w-full object-cover"
              />
              <button
                onClick={() => setARetirer(p.id)}
                aria-label={`Retirer ${p.caption ?? 'la photo'}`}
                className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-navy/75 text-white opacity-0 transition-opacity hover:bg-navy focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={aRetirer !== null}
        onClose={() => setARetirer(null)}
        onConfirm={() =>
          aRetirer &&
          retirer.mutate(
            { id: m.id, photoId: aRetirer },
            {
              onSuccess: () => {
                setARetirer(null)
                toast.success('Photo retirée')
              },
              onError: () => toast.error('La photo n’a pas été retirée'),
            },
          )
        }
        pending={retirer.isPending}
        tone="danger"
        title="Retirer cette photo ?"
        lead="Elle disparaît du compte rendu que le client consulte."
        detail="C’est définitif : il faudra la renvoyer pour la retrouver."
        confirmLabel="Retirer la photo"
      />
    </Card>
  )
}

// ── Liste de courses ────────────────────────────────────────────────────────

/** Où en est l'échange avec le client (Recettes §10.7), vu du batch cooker. */
const ETAT_LISTE: Record<ShoppingListStatus, string> = {
  preparing: 'Pas encore envoyée au client',
  sent: 'Envoyée, en attente de la réponse du client',
  update_sent: 'Mise à jour envoyée, en attente de la réponse du client',
  final_received: 'Le client a renvoyé ses coches',
  final_sent: 'Version finale envoyée : achetez ce qu’elle contient',
  frozen: 'Figée : achetez ce qu’elle contient',
}

function ShoppingCard({
  missionId,
  groceriesOpen,
  onOpenFull,
}: {
  missionId: string
  /** Recettes lot 4 : « Courses faites » se valide tant que la prestation est à venir ou en cours. */
  groceriesOpen: boolean
  onOpenFull: () => void
}) {
  const toast = useToast()
  const query = useMissionShoppingList(missionId)
  const envoyer = useSendMissionShoppingList()
  const finaliser = useFinalizeMissionShoppingList()
  const [aFinaliser, setAFinaliser] = useState(false)
  const groceries = useGroceries(missionId, 'chef')
  // Payées à part (carte enregistrée, mandat) : les tickets remplacent le montant libre.
  const groceriesPaidApart =
    !!groceries.data?.applies && !!groceries.data.status && groceries.data.status !== 'cancelled'
  // Les rayons en vigueur (l'API), à défaut la liste fixe.
  const aisles = useAisles()
  const groupes = query.data?.groups ?? []
  const lignes = groupes.reduce((n, g) => n + g.lines.length, 0)
  const corrigees = groupes.reduce((n, g) => n + g.lines.filter((l) => l.edited).length, 0)
  const liste = query.data
  const status = liste?.status ?? 'preparing'
  // L'API ne rend la réponse du client que si elle porte sur la dernière liste envoyée.
  const toutes = groupes.flatMap((g) => g.lines)
  const dejaLa = toutes.filter((l) => l.alreadyHave)
  const commentees = toutes.filter((l) => l.comment)
  const partielles = toutes.filter((l) => !l.alreadyHave && l.haveQty)

  const fige = status === 'frozen' || status === 'final_sent'
  // MajorD, 01/12 : la version finale, une fois les deux côtés cochés (ou sans réponse).
  const peutFinaliser =
    !fige && (liste?.shoppingByClient ? lignes > 0 : (liste?.version ?? 0) > 0)
  const finale = () =>
    finaliser.mutate(missionId, {
      onSuccess: () => {
        setAFinaliser(false)
        toast.success('Version finale envoyée', 'La liste est figée pour vous et pour le client.')
      },
      onError: (e) =>
        toast.error(
          'La version finale n’a pas été envoyée',
          reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
        ),
    })

  const envoi = () =>
    envoyer.mutate(missionId, {
      onSuccess: () =>
        toast.success('Liste envoyée', 'Le client est prévenu dans l’application.'),
      onError: (e) =>
        toast.error(
          'La liste n’a pas été envoyée',
          reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
        ),
    })

  return (
    <Card
      title="Liste de courses"
      action={
        <button onClick={onOpenFull} className="btn btn-outline px-3 py-1.5 text-xs">
          {fige ? 'Ouvrir et exporter' : 'Ouvrir et corriger'}
        </button>
      }
    >
      {query.isPending ? (
        <SkeletonGroup className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 rounded-xl" />
          ))}
        </SkeletonGroup>
      ) : query.isError ? (
        <p className="text-[13px] leading-relaxed text-ink-mid">
          La liste n’a pas pu être lue. Elle se calcule depuis les recettes de la
          prestation : si aucun de ses plats n’a de recette, il n’y a rien à
          calculer.
        </p>
      ) : lignes === 0 ? (
        <Empty text="Aucune ligne : les plats de cette prestation n’ont pas de recette renseignée." />
      ) : (
        <>
          <p className="mb-3 text-[13px] text-ink-mid">
            {lignes} ligne{lignes > 1 ? 's' : ''} sur {groupes.length} rayon
            {groupes.length > 1 ? 's' : ''}
            {corrigees > 0 && ` · ${corrigees} corrigée${corrigees > 1 ? 's' : ''} par vous`}
          </p>

          {liste?.shoppingByClient ? (
            <div className="mb-3 rounded-xl bg-cream-soft px-3 py-2.5">
              <p className="text-[12px] leading-relaxed text-ink-soft">
                {status === 'final_sent'
                  ? 'Version finale envoyée : le client fait les courses avec cette liste, figée.'
                  : 'Le client fait les courses : il lit cette liste dans son espace, vos corrections comprises. Envoyez la version finale quand elle est prête.'}
              </p>
              {peutFinaliser && (
                <button
                  type="button"
                  onClick={() => setAFinaliser(true)}
                  className="btn btn-primary mt-2.5 px-3 py-1.5 text-xs"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Envoyer la version finale de la liste de courses
                </button>
              )}
            </div>
          ) : (
            <div className="mb-3 rounded-xl bg-cream-soft px-3 py-2.5">
              <p className="flex flex-wrap items-center gap-1 text-[13px] font-semibold text-navy">
                {ETAT_LISTE[status]}
                <InfoPopover label="Comment marche l’envoi de la liste ?">
                  Le client coche ce qu’il a déjà, commente une ligne et vous renvoie sa
                  liste finale, autant de fois qu’il veut jusqu’à midi la veille. Ensuite
                  elle est figée : achetez ce qu’elle contient. S’il n’a rien renvoyé,
                  achetez toute la liste. Vos corrections n’arrivent chez lui qu’avec
                  « Envoyer la mise à jour ».
                </InfoPopover>
              </p>
              {liste?.deadline && (
                <p className="mt-0.5 text-[12px] text-ink-soft">
                  {new Date(liste.deadline) <= new Date()
                    ? liste.sentAt
                      ? `Figée depuis le ${longDate(liste.deadline)} à ${hour(liste.deadline)} : achetez la liste finale.`
                      : // Acceptée après midi la veille : rien n'a pu être envoyé, le client lit cette liste telle quelle.
                        'Figée : la prestation a été acceptée après la date limite. Le client voit cette liste telle quelle ; achetez-la.'
                    : `Date limite : ${longDate(liste.deadline)} à ${hour(liste.deadline)}`}
                </p>
              )}
              {liste?.pendingChanges && (
                <p className="mt-1.5 flex flex-wrap items-center gap-1 text-[12px] font-semibold text-amber-ink">
                  <span className="rounded-full bg-amber-soft px-2 py-0.5">
                    Modifications non envoyées
                  </span>
                  <InfoPopover label="Que veulent dire les modifications non envoyées ?">
                    Vos corrections sont enregistrées, mais le client voit encore la
                    dernière version envoyée. Il ne les verra qu’avec « Envoyer la mise à
                    jour » ; ses lignes dont la quantité change seront alors décochées.
                  </InfoPopover>
                </p>
              )}
              {liste?.pendingChanges && liste.changesSinceSent && (
                <ChangesSinceSent diff={liste.changesSinceSent} />
              )}
              {status === 'final_sent' && liste?.finalSentAt && (
                <p className="mt-0.5 text-[12px] text-ink-soft">
                  Envoyée le {longDate(liste.finalSentAt)} à {hour(liste.finalSentAt)}. Plus
                  rien ne change, ni chez vous ni chez le client.
                </p>
              )}
              {peutFinaliser && (
                <button
                  type="button"
                  onClick={() => setAFinaliser(true)}
                  className="btn btn-primary mt-2.5 mr-2 px-3 py-1.5 text-xs"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Envoyer la version finale de la liste de courses
                </button>
              )}
              {!fige && (
                <button
                  type="button"
                  onClick={envoi}
                  disabled={envoyer.isPending}
                  className={`btn mt-2.5 px-3 py-1.5 text-xs disabled:opacity-50 ${peutFinaliser ? 'btn-outline' : 'btn-primary'}`}
                >
                  {envoyer.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {(liste?.version ?? 0) > 0 ? 'Envoyer la mise à jour' : 'Envoyer la liste au client'}
                </button>
              )}
            </div>
          )}

          {/* Lot 6 : les courses payées à part, sous mandat ; sinon « Courses faites » (lot 4). */}
          {!liste?.shoppingByClient && <GroceriesChef missionId={missionId} />}
          {!liste?.shoppingByClient && !groceriesPaidApart && (
            <GroceriesDone
              key={`${liste?.groceries?.validatedAt ?? ''}|${liste?.groceries?.amountCents ?? ''}`}
              missionId={missionId}
              groceries={liste?.groceries}
              open={groceriesOpen}
            />
          )}

          {!liste?.shoppingByClient && (liste?.version ?? 0) > 0 && !liste?.marksUpdatedAt && (
            <p className="mb-3 flex flex-wrap items-center gap-1 text-[12px] leading-relaxed text-ink-soft">
              Le client n’a pas encore répondu à cette version de la liste.
              <InfoPopover label="Pourquoi je ne vois pas ses coches ?">
                Ses coches ne s’affichent que lorsqu’elles portent sur la dernière
                liste envoyée. Après un renvoi, il doit la vérifier à nouveau.
              </InfoPopover>
            </p>
          )}
          {(dejaLa.length > 0 || partielles.length > 0 || commentees.length > 0) && (
            <div className="mb-3 space-y-2 text-[12px] leading-relaxed">
              {dejaLa.length > 0 && (
                <p className="text-ink-mid">
                  <span className="font-semibold text-navy">Déjà chez le client, à ne pas acheter :</span>{' '}
                  {dejaLa.map((l) => l.name).join(', ')}
                </p>
              )}
              {partielles.length > 0 && (
                <div className="text-ink-mid">
                  <p className="font-semibold text-navy">À acheter en moins :</p>
                  <ul className="space-y-0.5">
                    {partielles.map((l) => (
                      <li key={`${l.name}|${l.unit}`}>
                        {l.name} : il en a {displayQuantity(l.haveQty ?? 0, l.unit)}, achetez{' '}
                        <strong className="text-navy">
                          {displayQuantity(l.toBuyQty ?? l.qty, l.unit)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {commentees.length > 0 && (
                <ul className="space-y-2">
                  {commentees.map((l) => (
                    <li key={`${l.name}|${l.unit}`} className="text-ink-mid">
                      <span className="font-semibold text-navy">{l.name}</span> : « {l.comment} »
                      {!liste?.shoppingByClient && !fige && (
                        <ReplyField
                          key={l.chefReply?.repliedAt ?? 'none'}
                          missionId={missionId}
                          line={l}
                        />
                      )}
                      {(liste?.shoppingByClient || fige) && l.chefReply && (
                        <span className="block text-ink-soft">Votre réponse : {l.chefReply.reply}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <ul className="flex flex-wrap gap-1.5">
            {groupes.map((g) => (
              <li
                key={g.aisle}
                className="rounded-full bg-cream-soft px-2.5 py-1 text-xs text-navy"
              >
                {aisleLabel(g.aisle, aisles)}
                <span className="ml-1.5 tabular-nums text-ink-soft">{g.lines.length}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={aFinaliser}
        onClose={() => setAFinaliser(false)}
        onConfirm={finale}
        pending={finaliser.isPending}
        title="Envoyer la version finale ?"
        lead="La liste telle qu’elle est maintenant part chez le client et devient la liste de référence des courses."
        detail={
          liste?.shoppingByClient || liste?.marksUpdatedAt
            ? 'Ensuite, plus rien ne change : ni vos corrections, ni les coches du client.'
            : 'Le client n’a pas encore renvoyé ses coches. Ensuite, plus rien ne change : ni vos corrections, ni ses coches.'
        }
        confirmLabel="Envoyer la version finale"
      />
    </Card>
  )
}

/** Ce qui change entre la liste envoyée et la liste en cours. */
function ChangesSinceSent({
  diff,
}: {
  diff: NonNullable<MissionShoppingList['changesSinceSent']>
}) {
  const q = (l: MissionLine) => `${l.name} (${displayQuantity(l.qty, l.unit)})`
  return (
    <ul className="mt-1 space-y-0.5 text-[12px] text-ink-mid">
      {diff.added.map((l) => (
        <li key={`a|${l.name}|${l.unit}`}>+ Ajoutée : {q(l)}</li>
      ))}
      {diff.removed.map((l) => (
        <li key={`r|${l.name}|${l.unit}`}>− Retirée : {q(l)}</li>
      ))}
      {diff.changed.map(({ before, after }) => (
        <li key={`c|${after.name}|${after.unit}`}>
          ± {after.name} : {displayQuantity(before.qty, before.unit)} →{' '}
          {displayQuantity(after.qty, after.unit)}
        </li>
      ))}
    </ul>
  )
}

/** Réponse du batch cooker au commentaire d'une ligne (280 caractères ; vide efface). */
function ReplyField({ missionId, line }: { missionId: string; line: MissionLine }) {
  const toast = useToast()
  const reply = useReplyShoppingComments()
  const [texte, setTexte] = useState(line.chefReply?.reply ?? '')
  const envoie = () =>
    reply.mutate(
      {
        id: missionId,
        replies: [{ name: line.name, unit: line.unit, reply: texte.trim() || null }],
      },
      {
        onSuccess: () => toast.success('Réponse envoyée', 'Le client est prévenu.'),
        onError: (e) =>
          toast.error(
            'La réponse n’a pas été envoyée',
            reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
          ),
      },
    )
  return (
    <span className="mt-1 flex items-center gap-1.5">
      <input
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        maxLength={280}
        placeholder="Répondre au client…"
        aria-label={`Réponse à propos de ${line.name}`}
        className="input-base min-w-0 flex-1 py-1 text-[12px]"
      />
      <button
        type="button"
        onClick={envoie}
        disabled={reply.isPending || texte.trim() === (line.chefReply?.reply ?? '')}
        className="btn btn-outline px-2.5 py-1 text-xs disabled:opacity-50"
      >
        {reply.isPending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : 'Répondre'}
      </button>
    </span>
  )
}

/**
 * Le nom d'une ligne, avec les suggestions de la liste d'ingrédients : en
 * choisissant une entrée, le rayon suit. Un nom libre reste permis (l'API ne
 * relie pas la ligne à un ingrédient).
 */
function IngredientNameInput({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (name: string, aisle?: string) => void
}) {
  const listId = useId()
  const found = useIngredientSearch(value).data ?? []
  return (
    <>
      <input
        value={value}
        list={listId}
        autoComplete="off"
        onChange={(e) => {
          const name = e.target.value
          const hit = found.find((x) => x.name.toLowerCase() === name.trim().toLowerCase())
          onChange(name, hit?.aisle ?? undefined)
        }}
        aria-label={label}
        className="input-base min-w-32 flex-1 py-2"
      />
      <datalist id={listId}>
        {found.map((x) => (
          <option key={x.id} value={x.name} />
        ))}
      </datalist>
    </>
  )
}

/** Une ligne de la liste, avec son rayon. */
type LigneCourses = MissionLine & { aisle: string }

/** Ce que l'API exige d'une ligne pour l'enregistrer. */
const estComplete = (l: LigneCourses) =>
  Boolean(l.name.trim() && Number.isFinite(l.qty) && l.unit.trim() && l.aisle.trim())

/** La ligne qu'on modifie, champs ouverts. « Valider » la referme ; l'envoi reste au bouton du bas. */
function LigneOuverte({
  ligne: l,
  rang,
  units,
  aisles,
  onChange,
  onRetirer,
  onFermer,
}: {
  ligne: LigneCourses
  rang: number
  units: { code: string; label: string }[]
  aisles: { code: string; label: string }[]
  onChange: (patch: Partial<LigneCourses>) => void
  onRetirer: () => void
  onFermer: () => void
}) {
  return (
    <div className="my-2 rounded-xl bg-cream-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full sm:w-auto sm:min-w-48 sm:flex-1">
          <IngredientNameInput
            value={l.name}
            label={`Produit ${rang + 1}`}
            onChange={(name, aisle) => onChange(aisle ? { name, aisle } : { name })}
          />
        </div>
        {l.unit === TO_TASTE ? (
          <span className="px-1 text-xs leading-tight text-ink-soft">sans quantité</span>
        ) : (
          <input
            type="number"
            step="any"
            min={0}
            value={Number.isFinite(l.qty) ? l.qty : ''}
            // Vidé, le champ n'est pas « 0 » : la ligne redevient à compléter.
            onChange={(e) =>
              onChange({ qty: e.target.value === '' ? Number.NaN : Number(e.target.value) })
            }
            aria-label={`Quantité de ${l.name || 'la ligne'}`}
            className="input-base w-24 shrink-0 py-2"
          />
        )}
        <select
          value={l.unit}
          onChange={(e) =>
            onChange({
              unit: e.target.value,
              // « selon le goût » n'a pas de nombre : l'API le lit comme zéro.
              ...(e.target.value === TO_TASTE
                ? { qty: 0 }
                : // En quittant « selon le goût », la quantité repart vide : pas un « 0 » affiché.
                  l.unit === TO_TASTE
                  ? { qty: Number.NaN }
                  : {}),
            })
          }
          aria-label={`Unité de ${l.name || 'la ligne'}`}
          className="input-base w-28 shrink-0 py-2"
        >
          <option value="">Unité</option>
          {units.map((u) => (
            <option key={u.code} value={u.code}>
              {u.label}
            </option>
          ))}
        </select>
        <select
          value={l.aisle}
          onChange={(e) => onChange({ aisle: e.target.value })}
          aria-label={`Rayon de ${l.name || 'la ligne'}`}
          className="input-base w-full shrink-0 py-2 sm:w-52"
        >
          <option value="">Rayon</option>
          {aisles.map((a) => (
            <option key={a.code} value={a.code}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-mid">
          <input
            type="checkbox"
            checked={!!l.providedByChef}
            onChange={(e) => onChange({ providedByChef: e.target.checked })}
            className="h-4 w-4 accent-navy"
          />
          J’apporte ce produit
        </label>
        <button
          type="button"
          onClick={onRetirer}
          className="btn ml-auto px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Retirer
        </button>
        <button type="button" onClick={onFermer} className="btn btn-navy px-3 py-1.5 text-xs">
          <Check className="h-4 w-4" aria-hidden /> Valider
        </button>
      </div>
    </div>
  )
}

/**
 * La liste, telle qu'on la veut.
 *
 * `PUT` envoie **la liste entière** : ce qui diffère des recettes est gardé
 * comme correction et survit aux recalculs, une ligne calculée qu'on retire
 * est barrée. On édite donc une copie locale, et on l'envoie d'un bloc.
 */
function ShoppingEditor({ missionId }: { missionId: string }) {
  const toast = useToast()
  const query = useMissionShoppingList(missionId)
  const save = useSaveMissionShoppingList()
  const reset = useResetMissionShoppingList()
  const units = useUnits()
  const aisles = useAisles()

  type Row = LigneCourses
  const [brouillon, setBrouillon] = useState<Row[] | null>(null)
  const [aRemettre, setARemettre] = useState(false)
  /** Le rang de la ligne dont les champs sont ouverts (03/12) : les autres se lisent. */
  const [ouverte, setOuverte] = useState<number | null>(null)

  const serveur: Row[] = (query.data?.groups ?? []).flatMap((g) =>
    g.lines.map((l) => ({ ...l, aisle: g.aisle })),
  )
  const lignes = brouillon ?? serveur
  const modifie = brouillon !== null

  const changer = (i: number, patch: Partial<Row>) =>
    setBrouillon(lignes.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  if (query.isPending) {
    return (
      <SkeletonGroup className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-10 rounded-xl" />
        ))}
      </SkeletonGroup>
    )
  }

  if (query.isError) {
    return (
      <p className="text-sm leading-relaxed text-ink-mid">
        La liste n’a pas pu être lue. Elle se calcule depuis les recettes de la
        prestation.
      </p>
    )
  }

  const valides = lignes.filter(estComplete)
  const incompletes = lignes.length - valides.length
  const status = query.data?.status ?? 'preparing'
  // Version finale envoyée, ou date limite passée : on lit et on exporte, on ne corrige plus.
  const fige = status === 'final_sent' || status === 'frozen'

  /* Les lignes rangées par rayon, dans l'ordre des rayons du magasin : le même
     format que chez le client. Une ligne garde son rang dans le brouillon. */
  const ordre = aisles.map((a) => a.code)
  const rang = (aisle: string) => (ordre.indexOf(aisle) < 0 ? 99 : ordre.indexOf(aisle))
  const parRayon = lignes
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rang(a.l.aisle) - rang(b.l.aisle))
  const exporter = () => {
    const texte = listeEnTexte(query.data?.groups ?? [], {
      libelles: aisles,
      titre: `Liste de courses${query.data?.persons ? ` · ${personnesLabel(query.data.persons)}` : ''}`,
    })
    navigator.clipboard?.writeText(texte).catch(() => {})
    telechargerTexte('liste-de-courses.txt', texte)
    toast.success('Liste exportée', 'Le fichier est téléchargé et le texte copié.')
  }
  const boutonExport = (
    <button
      type="button"
      onClick={exporter}
      disabled={modifie}
      title={modifie ? 'Enregistrez d’abord vos corrections' : undefined}
      className="btn btn-outline shrink-0 px-3 py-1.5 text-xs disabled:opacity-55"
    >
      <Download className="h-3.5 w-3.5" aria-hidden /> Exporter
    </button>
  )

  if (fige) {
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-prose text-[13px] leading-relaxed text-ink-mid">
            {status === 'final_sent'
              ? 'Version finale envoyée : la liste est figée, pour vous et pour le client.'
              : 'Date limite passée : la liste est figée. Achetez ce qu’elle contient.'}
          </p>
          {boutonExport}
        </div>
        <ListeParRayon groups={query.data?.groups ?? []} aisles={aisles} />
      </div>
    )
  }

  return (
    <div>
      {(query.data?.dishes?.length ?? 0) > 0 && (
        <PortionsParPlat
          missionId={missionId}
          dishes={query.data!.dishes!}
          persons={query.data?.persons ?? null}
          disabled={modifie}
        />
      )}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-prose items-center gap-1 text-[13px] leading-relaxed text-ink-mid">
          {lignes.length} produit{lignes.length > 1 ? 's' : ''}, d’après vos recettes et les
          portions de chaque plat.
          <InfoPopover label="Comment marche cette liste ?">
            Elle additionne les fiches de courses de vos plats. Vos corrections survivent aux
            recalculs : une ligne retirée reste retirée. « J’apporte » marque un produit que vous
            avez déjà : le client le voit dans « Apporté par votre batch cooker », sans case à
            cocher. Pour en apporter toujours les mêmes, déclarez-les dans vos paramètres. Si la
            liste est déjà envoyée, le client ne voit vos corrections qu’après « Envoyer la mise à
            jour ».
          </InfoPopover>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {query.data?.persons != null && (
            <span className="rounded-full bg-cream-soft px-2.5 py-1 text-xs font-semibold text-ink-mid">
              {personnesLabel(query.data.persons)}
            </span>
          )}
          {boutonExport}
        </div>
      </div>

      {lignes.length === 0 ? (
        <Empty text="Aucune ligne. Les plats de cette prestation n’ont pas de recette renseignée." />
      ) : (
        <ul>
          {parRayon.map(({ l, i }, k) => (
            <li key={i}>
              {(k === 0 || parRayon[k - 1].l.aisle !== l.aisle) && (
                <p
                  className={`pb-1 text-xs font-semibold uppercase tracking-[0.08em] text-amber-ink ${k === 0 ? '' : 'pt-5'}`}
                >
                  {aisleLabel(l.aisle, aisles) ?? 'Rayon à choisir'}
                </p>
              )}
              {ouverte === i ? (
                <LigneOuverte
                  ligne={l}
                  rang={i}
                  units={units}
                  aisles={aisles}
                  onChange={(patch) => changer(i, patch)}
                  onRetirer={() => {
                    setBrouillon(lignes.filter((_, j) => j !== i))
                    setOuverte(null)
                  }}
                  onFermer={() => setOuverte(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 border-b border-[var(--line)] py-1.5">
                  <span className="min-w-0 flex-1 py-1">
                    <span className="block text-sm font-semibold leading-snug text-navy [overflow-wrap:anywhere]">
                      {l.name.trim() || 'Produit sans nom'}
                    </span>
                    {(l.optional ||
                      (l.edited && !modifie) ||
                      !estComplete(l) ||
                      (l.fromDishes?.length ?? 0) > 0) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
                        {!estComplete(l) && (
                          <span className="font-semibold text-amber-ink">À compléter</span>
                        )}
                        {l.optional && <OptionalBadge />}
                        {l.edited && !modifie && (
                          <span className="font-semibold text-amber-ink">Corrigé</span>
                        )}
                        {(l.fromDishes?.length ?? 0) > 0 && <span>{l.fromDishes!.join(' · ')}</span>}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-ink-mid">
                    {Number.isFinite(l.qty) ? displayQuantity(l.qty, l.unit) : '—'}
                  </span>
                  <label className="flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-mid max-sm:order-last max-sm:w-full">
                    <input
                      type="checkbox"
                      checked={!!l.providedByChef}
                      onChange={(e) => changer(i, { providedByChef: e.target.checked })}
                      aria-label={`J’apporte ${l.name || 'cette ligne'}`}
                      className="h-4 w-4 accent-navy"
                    />
                    J’apporte
                  </label>
                  <button
                    type="button"
                    onClick={() => setOuverte(i)}
                    aria-label={`Modifier ${l.name || 'cette ligne'}`}
                    className="hit flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-cream-soft hover:text-navy"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => {
          setBrouillon([...lignes, { name: '', qty: 1, unit: 'g', aisle: aisles[0]?.code ?? '' }])
          setOuverte(lignes.length)
        }}
        className="btn btn-outline mt-4 text-xs"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter un produit
      </button>

      {incompletes > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-soft/60 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#8B6200]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {incompletes === 1
            ? 'Une ligne est incomplète : elle ne sera pas envoyée. Il faut un nom, une quantité, une unité et un rayon.'
            : `${incompletes} lignes sont incomplètes : elles ne seront pas envoyées.`}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[rgba(31,42,55,0.08)] pt-4">
        <button
          type="button"
          disabled={!modifie || save.isPending || valides.length === 0}
          onClick={() =>
            save.mutate(
              { id: missionId, lines: valides as Required<Row>[] },
              {
                onSuccess: () => {
                  setBrouillon(null)
                  setOuverte(null)
                  toast.success('Liste de courses enregistrée')
                },
                onError: (e) =>
                  toast.error(
                    'La liste n’a pas été enregistrée',
                    apiMessage(e),
                  ),
              },
            )
          }
          className="btn btn-primary text-xs disabled:opacity-55"
        >
          {save.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden />
          )}
          Enregistrer mes corrections
        </button>

        {modifie && (
          <button
            type="button"
            onClick={() => {
              setBrouillon(null)
              setOuverte(null)
            }}
            className="btn btn-outline text-xs"
          >
            Annuler mes changements
          </button>
        )}

        <button
          type="button"
          onClick={() => setARemettre(true)}
          disabled={reset.isPending}
          className="btn ml-auto text-xs text-ink-mid hover:text-navy"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Revenir à la liste calculée
        </button>
      </div>

      <ConfirmDialog
        open={aRemettre}
        onClose={() => setARemettre(false)}
        onConfirm={() =>
          reset.mutate(missionId, {
            onSuccess: () => {
              setARemettre(false)
              setBrouillon(null)
              setOuverte(null)
              toast.success('Liste remise à son calcul')
            },
            onError: () => toast.error('La remise à zéro a échoué'),
          })
        }
        pending={reset.isPending}
        tone="danger"
        title="Abandonner vos corrections ?"
        lead="La liste redevient celle que vos recettes donnent, pour les portions de chaque plat."
        detail="Toutes vos corrections sont perdues : les lignes ajoutées, les quantités changées et celles que vous aviez retirées."
        confirmLabel="Revenir à la liste calculée"
      />
    </div>
  )
}

/**
 * La liste rangée par rayon, en lecture : le même format que chez le client, avec
 * ce qu'il a déjà barré et les plats qui demandent chaque ligne.
 */
function ListeParRayon({
  groups,
  aisles,
}: {
  groups: MissionShoppingList['groups']
  aisles: { code: string; label: string }[]
}) {
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.aisle}>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-ink">
            {aisleLabel(g.aisle, aisles)}
          </p>
          <ul className="divide-y divide-[rgba(31,42,55,0.06)]">
            {g.lines.map((l) => {
              const barree = l.alreadyHave || l.providedByChef
              return (
                <li
                  key={`${l.name}|${l.unit}`}
                  className="flex items-baseline justify-between gap-3 py-2 text-[13px]"
                >
                  <span className={barree ? 'text-ink-soft line-through' : 'font-semibold text-navy'}>
                    {l.name}
                    <span className="block text-[11px] font-normal text-ink-soft no-underline">
                      {[
                        ...(l.fromDishes ?? []),
                        l.alreadyHave ? 'le client l’a déjà' : null,
                        l.providedByChef ? 'vous l’apportez' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 tabular-nums ${barree ? 'text-ink-soft line-through' : 'text-ink-mid'}`}
                  >
                    {displayQuantity(l.haveQty ? (l.toBuyQty ?? l.qty) : l.qty, l.unit)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/**
 * Portions par plat (MajorD, 01/12) : chaque plat est cuisiné pour les personnes
 * réservées (1 personne = 1 portion). Le batch cooker peut en ajuster un, un gâteau
 * entier de 7 parts pour 5 personnes ; la liste suit au prorata, le prix du client
 * ne bouge pas.
 */
function PortionsParPlat({
  missionId,
  dishes,
  persons,
  disabled,
}: {
  missionId: string
  dishes: NonNullable<MissionShoppingList['dishes']>
  persons: number | null
  disabled: boolean
}) {
  const toast = useToast()
  const regler = useSetDishPortions()
  const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  const changer = (mealId: string, portions: number) =>
    regler.mutate(
      { id: missionId, mealId, portions },
      {
        onError: (e) =>
          toast.error(
            'Les portions n’ont pas été changées',
            reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
          ),
      },
    )

  return (
    <section className="mb-5 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-white p-4">
      <p className="flex items-center gap-1 font-display text-[15px] font-bold text-navy">
        Portions par plat
        <InfoPopover label="Comment ajuster les portions d’un plat ?">
          Le client réserve pour des personnes : chaque plat est cuisiné pour autant de
          portions (1 personne = 1 portion). Vous pouvez en ajuster un, par exemple
          garder un gâteau entier de 7 parts pour 5 personnes. La liste de courses se
          recalcule au prorata, vos corrections gardées. Le prix du client ne change
          pas, et il ne voit que des personnes.
        </InfoPopover>
      </p>
      {disabled && (
        <p className="mt-1 text-[12px] text-ink-soft">
          Enregistrez ou annulez vos corrections avant d’ajuster les portions.
        </p>
      )}
      <ul className="mt-2 divide-y divide-[rgba(31,42,55,0.06)]">
        {dishes.map((d) => {
          const ajuste = persons != null && d.portions !== persons
          return (
            <li key={d.mealId} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-navy">{d.name}</span>
                <span className="block text-[11px] text-ink-soft">
                  Recette pour {nombre(d.recipePortions)} portion{d.recipePortions > 1 ? 's' : ''} ·
                  quantités × {nombre(d.portions / (d.recipePortions || 1))}
                  {ajuste && (
                    <span className="ml-1.5 rounded-full bg-amber-soft px-2 py-0.5 font-semibold text-amber-ink">
                      ajusté
                    </span>
                  )}
                </span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(31,42,55,0.16)] px-1.5 py-1">
                <button
                  type="button"
                  disabled={disabled || regler.isPending || d.portions <= 1}
                  onClick={() => changer(d.mealId, d.portions - 1)}
                  aria-label={`Une portion de moins, ${d.name}`}
                  className="hit flex h-7 w-7 items-center justify-center rounded-full text-navy disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="min-w-20 text-center text-[13px] font-semibold tabular-nums text-navy">
                  {nombre(d.portions)} portion{d.portions > 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  disabled={disabled || regler.isPending || d.portions >= 100}
                  onClick={() => changer(d.mealId, d.portions + 1)}
                  aria-label={`Une portion de plus, ${d.name}`}
                  className="hit flex h-7 w-7 items-center justify-center rounded-full text-navy disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ── Fiche recette ───────────────────────────────────────────────────────────

function RecipeSheetDialog({
  missionId,
  status,
  dish,
  reference,
  onClose,
}: {
  missionId: string
  status: BookingStatus
  dish: { dishId: string; nom: string } | null
  reference: string | null
  onClose: () => void
}) {
  const toast = useToast()
  const query = useMissionRecipeSheet(missionId, dish?.dishId)
  const repin = useRepinMissionRecipes()
  const diets = useDiets()
  const allergens = useAllergens()
  const stepTypes = useStepTypes()
  const reheatModes = useReheatModes(REHEAT_MODES)
  const [aBasculer, setABasculer] = useState(false)

  const f = query.data

  return (
    <>
      <DocDialog
        open={dish !== null}
        onOpenChange={(v) => !v && onClose()}
        title={dish ? `Fiche — ${dish.nom}` : 'Fiche recette'}
        description={
          f
            ? `${f.portions} portions${reference ? ` · prestation n° ${reference}` : ''}`
            : undefined
        }
      >
        <div className="p-5 sm:p-6">
          {query.isPending ? (
            <SkeletonGroup className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 rounded-xl" />
              ))}
            </SkeletonGroup>
          ) : query.isError || !f ? (
            <p className="text-sm leading-relaxed text-ink-mid">
              Cette fiche n’a pas pu être lue. Elle n’existe que pour un plat de
              la prestation dont la recette est renseignée.
            </p>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-xl font-bold text-navy">{f.dish.name}</h3>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {[countryLabel(f.dish.country), `${f.portions} portions`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              {f.version.newerAvailable && (
                <div className="rounded-2xl border border-amber/40 bg-amber-soft/50 p-4">
                  <p className="flex items-start gap-2 text-[13px] font-semibold text-[#8B6200]">
                    <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    Cette prestation cuisine la version {f.version.pinned} de votre
                    recette ; vous en êtes à la version {f.version.current}.
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-ink-mid">
                    C’est voulu : une prestation ne change pas sous les pieds du
                    client qui l’a réservée. Vous pouvez la basculer sur votre
                    version actuelle, tant qu’elle n’a pas commencé.
                  </p>
                  <button
                    onClick={() => setABasculer(true)}
                    disabled={repin.isPending}
                    className="btn btn-outline mt-3 text-xs"
                  >
                    Basculer sur ma recette actuelle
                  </button>
                </div>
              )}

              {(f.dish.diets.length > 0 || f.dish.customDiets.length > 0) && (
                <Section titre="Régimes">
                  <div className="flex flex-wrap gap-1.5">
                    {f.dish.diets.map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-mint/50 px-2.5 py-1 text-[12px] text-mint-ink"
                      >
                        {refLabel(diets, d)}
                      </span>
                    ))}
                    {f.dish.customDiets.map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-mint/40 px-2.5 py-1 text-xs text-mint-ink"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              <Section titre="Allergènes">
                {f.dish.allergensNone ? (
                  <p className="text-[13px] text-mint-ink">
                    Aucun des 14 allergènes réglementés.
                  </p>
                ) : f.dish.allergens.length === 0 && f.dish.customAllergens.length === 0 ? (
                  <p className="text-[13px] text-amber-ink">Non renseignés sur ce plat.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {f.dish.allergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-red-50 px-2.5 py-1 text-[12px] text-red-700"
                      >
                        {refLabel(allergens, a)}
                      </span>
                    ))}
                    {f.dish.customAllergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                )}
              </Section>

              <Section titre={`Ingrédients pour ${f.portions} portions`}>
                {f.recipe.ingredients.length === 0 ? (
                  <p className="text-[13px] text-ink-soft">Aucun ingrédient.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {f.recipe.ingredients.map((ing, i) => (
                      <li
                        key={`${ing.name}-${i}`}
                        className="flex items-baseline justify-between gap-3 text-[13px]"
                      >
                        <span className="text-navy">{ing.name}</span>
                        <span className="shrink-0 tabular-nums text-ink-mid">
                          {displayQuantity(ing.qty, ing.unit)}
                          {ing.aisle && (
                            <span className="ml-2 text-ink-soft">{aisleLabel(ing.aisle)}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section titre="Préparation">
                {f.recipe.steps.length === 0 ? (
                  <p className="text-[13px] text-ink-soft">Aucune étape écrite.</p>
                ) : (
                  <ol className="space-y-2">
                    {f.recipe.steps.map((s, i) => (
                      <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed">
                        <span
                          aria-hidden
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-cream-deep text-xs font-semibold tabular-nums text-navy"
                        >
                          {i + 1}
                        </span>
                        <span className="text-ink-mid">
                          {(s.type || s.durationMinutes) && (
                            <span className="mr-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                              {[
                                s.type ? refLabel(stepTypes, s.type) : null,
                                s.durationMinutes ? `${s.durationMinutes} min` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                          {s.text}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </Section>

              {(reheatingLine(f.recipe.reheating, reheatModes) ||
                storageLine(f.recipe.storage)) && (
                  <Section titre="Après la session">
                    <ul className="space-y-1 text-[13px] text-ink-mid">
                      {reheatingLine(f.recipe.reheating, reheatModes) && (
                        <li>Réchauffage · {reheatingLine(f.recipe.reheating, reheatModes)}</li>
                      )}
                      {storageLine(f.recipe.storage) && (
                        <li>Conservation · {storageLine(f.recipe.storage)}</li>
                      )}
                    </ul>
                    {f.recipe.reheating?.note && (
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                        {f.recipe.reheating.note}
                      </p>
                    )}
                  </Section>
                )}

              {dish && (
                <DishNotesForm
                  // Repart des notes enregistrées quand elles changent.
                  key={`${dish.dishId}:${f.notes?.reheating ?? ''}:${f.notes?.storage ?? ''}`}
                  missionId={missionId}
                  dishId={dish.dishId}
                  status={status}
                  saved={f.notes}
                />
              )}
            </div>
          )}
        </div>
      </DocDialog>

      <ConfirmDialog
        open={aBasculer}
        onClose={() => setABasculer(false)}
        onConfirm={() =>
          repin.mutate(missionId, {
            onSuccess: () => {
              setABasculer(false)
              toast.success(
                'Prestation basculée sur vos recettes actuelles',
                'La liste de courses a été recalculée ; vos corrections sont gardées.',
              )
            },
            onError: (e) =>
              toast.error(
                'La bascule a été refusée',
                apiMessage(e),
              ),
          })
        }
        pending={repin.isPending}
        title="Basculer sur vos recettes actuelles ?"
        lead="Toutes les fiches de cette prestation passeront à la version actuelle de vos recettes, et la liste de courses sera recalculée."
        detail="Vos corrections de liste sont gardées. Le geste est enregistré, et devient impossible une fois la prestation commencée."
        confirmLabel="Basculer"
      />
    </>
  )
}

// ── Notes du plat, pour cette prestation ───────────────────────────────────

const NOTE_MAX = 500

/**
 * Ce que le batch cooker écrit de ce plat tel qu'il l'a cuisiné chez ce
 * client : réchauffage et conservation. Rattaché à la prestation, pas à la
 * recette (retours de test du 09/11) : les consignes de la recette, plus
 * haut, ne bougent pas. Le client les lit dans « Réchauffage & conservation »
 * une fois la prestation terminée.
 */
function DishNotesForm({
  missionId,
  dishId,
  status,
  saved,
}: {
  missionId: string
  dishId: string
  status: BookingStatus
  saved?: { reheating: string | null; storage: string | null }
}) {
  const toast = useToast()
  const save = useSaveDishNotes()
  const [reheating, setReheating] = useState(saved?.reheating ?? '')
  const [storage, setStorage] = useState(saved?.storage ?? '')
  const ouvert = DISH_NOTES_OPEN.includes(status)
  const modifie =
    reheating.trim() !== (saved?.reheating ?? '') || storage.trim() !== (saved?.storage ?? '')

  const champ =
    'w-full rounded-xl border border-[rgba(31,42,55,0.12)] bg-paper px-3 py-2 text-[13px] text-ink outline-none placeholder:text-ink-soft/80 focus-visible:border-[rgba(31,42,55,0.35)] disabled:bg-cream-soft disabled:text-ink-soft'

  return (
    <div className="rounded-2xl border border-[rgba(31,42,55,0.08)] p-4">
      <p className="flex flex-wrap items-center gap-1 text-[13px] font-semibold text-navy">
        Vos notes pour ce client
        <InfoPopover label="À quoi servent ces notes ?">
          Elles disent comment réchauffer et garder ce plat tel que vous l’avez cuisiné
          pour cette prestation — une cuisson plus courte, un contenant différent. Elles
          s’ajoutent aux consignes de la recette sans les remplacer, et ne valent que pour
          cette prestation. Le client les lit une fois la prestation terminée.
        </InfoPopover>
      </p>
      {!ouvert && (
        <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
          Vous pourrez les écrire dès que vous passez « En cuisine ».
        </p>
      )}
      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            { missionId, dishId, notes: { reheatingNote: reheating, storageNote: storage } },
            {
              onSuccess: () => toast.success('Notes enregistrées', 'Le client les verra sur sa fiche.'),
              onError: (err) => toast.error('Notes non enregistrées', apiMessage(err)),
            },
          )
        }}
      >
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-ink-mid">Réchauffage</span>
          <textarea
            value={reheating}
            onChange={(e) => setReheating(e.target.value)}
            maxLength={NOTE_MAX}
            rows={2}
            disabled={!ouvert}
            placeholder="Ex. Four à 160 °C, 15 min, couvercle retiré."
            className={champ}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-ink-mid">Conservation</span>
          <textarea
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
            maxLength={NOTE_MAX}
            rows={2}
            disabled={!ouvert}
            placeholder="Ex. Réfrigérateur, 3 jours ; se congèle bien."
            className={champ}
          />
        </label>
        {ouvert && (
          <button
            type="submit"
            disabled={!modifie || save.isPending}
            className="btn btn-outline text-xs disabled:opacity-50"
          >
            {save.isPending ? 'Enregistrement…' : 'Enregistrer les notes'}
          </button>
        )}
      </form>
    </div>
  )
}

// ── Petits blocs ────────────────────────────────────────────────────────────

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {titre}
      </p>
      {children}
    </div>
  )
}

function Info2({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 shrink-0 text-amber-ink" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-ink-soft">{label}</dt>
        <dd className="text-[13px] font-medium text-navy">{value}</dd>
      </div>
    </div>
  )
}

function DocRow({
  icon,
  label,
  detail,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  detail: string
  onClick: () => void
}) {
  return (
    <li>
      <button
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-xl border border-[rgba(31,42,55,0.08)] px-3 py-2.5 text-left transition-colors hover:border-[rgba(31,42,55,0.2)] hover:bg-cream-soft"
      >
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cream-soft text-navy"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-navy">{label}</span>
          <span className="block text-xs text-ink-soft">{detail}</span>
        </span>
      </button>
    </li>
  )
}

/** Les plats de remplacement : mes plats publiés, lus seulement quand il en faut. */
function ChefConflicts({ booking }: { booking: Booking }) {
  const dishes = useDishes()
  const published = (dishes.data ?? []).filter((d) => d.status === 'published')
  return <AllergyConflicts booking={booking} side="chef" candidates={published} />
}
