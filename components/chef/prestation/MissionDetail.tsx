'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  Clock,
  FileText,
  Info,
  Loader2,
  MapPin,
  RotateCw,
  UserRound,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import DocDialog from '@/components/chef/documents/DocDialog'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { refLabel, useAllergens, useDiets } from '@/lib/api/referentials'
import {
  bookingPortions,
  bookingLabel,
  bookingStatusText,
  bookingStatusTone,
  euros,
  hour,
  longDate,
  nextTransition,
  sessionStepsClosed,
  slot,
  useAdvanceBooking,
  useAnswerReschedule,
  useChefBooking,
  useProposeReschedule,
  type Booking,
} from '@/lib/api/bookings'
import { personnesLabel } from '@/lib/offres/supplements'
import { apiMessage } from '@/lib/api/messages'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { PaymentInvoiceList } from '@/components/shared/PaymentInvoiceList'
import { AllergyBadge, AllergyConflicts } from '@/components/shared/AllergyStatus'
import { useDishes } from '@/lib/api/chef-catalog'
import EatBeforeCard from '@/components/chef/prestation/EatBeforeCard'
import { RequestAnswer, RescheduleCard } from './Echanges'
import { ShoppingCard } from './ShoppingCard'
import { PhotosCard } from './PhotosCard'
import { RecipeSheetDialog } from './RecipeSheetDialog'
import { ShoppingEditor } from './ShoppingEditor'
import { quandCourt } from './outils'

// ── Le détail ───────────────────────────────────────────────────────────────

export function MissionDetail({ id, onBack }: { id: string; onBack: () => void }) {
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

        {/* Courses annulées (06/12) : l'alerte qu'on ne peut pas manquer, en tête. */}
        {m.groceries?.cancelledAt && m.status !== 'cancelled' && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Courses annulées le {quandCourt(m.groceries.cancelledAt)}.</span>{' '}
              Ne faites pas ces courses : le client achète lui-même les ingrédients de la liste
              finale. La prestation est maintenue.
            </p>
          </div>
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
            {/* La date est passée (06/12) : les étapes se ferment, l'équipe tranche. */}
            {!suite && sessionStepsClosed(m) && (
              <Card>
                <p className="text-sm font-semibold text-navy">La date est passée</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
                  Les étapes de cette prestation ne se pointent plus. Prestation faite mais pas
                  pointée, client absent, empêchement : dites-le à Lab’s Food, l’équipe s’en
                  occupe.
                </p>
                <Link
                  href="/espace-chef/messagerie"
                  className="btn btn-outline mt-3 w-full justify-center text-xs"
                >
                  Écrire à Lab’s Food
                </Link>
              </Card>
            )}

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
