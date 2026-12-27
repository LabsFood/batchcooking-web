'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, Clock, RotateCw, UserRound } from 'lucide-react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import DocDialog from '@/components/chef/documents/DocDialog'
import { bookingPortions, hour, longDate, useChefBooking, type Booking } from '@/lib/api/bookings'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { AllergyConflicts } from '@/components/shared/AllergyStatus'
import { useDishes } from '@/lib/api/chef-catalog'
import { RequestAnswer } from './Echanges'
import { ProposerReport } from '@/components/shared/report/ProposerReport'
import { ReponseReport } from '@/components/shared/report/ReponseReport'
import { ArtemisRetient } from './ArtemisRetient'
import { ASavoir } from './ASavoir'
import { Documents } from './Documents'
import { PlanCarte } from './PlanCarte'
import { Reperes } from './Reperes'
import { ShoppingCard } from './ShoppingCard'
import { PhotosCard } from './PhotosCard'
import { RecipeSheetDialog } from './RecipeSheetDialog'
import { ShoppingEditor } from './ShoppingEditor'
import { quandCourt } from './outils'
import { ConservationCard } from './ConservationCard'
import { ModifierPlats } from './ModifierPlats'
import { EtapeSuivante } from './EtapeSuivante'
import { NePlusGarder } from './SessionReguliere'

// ── Le détail ───────────────────────────────────────────────────────────────

export function MissionDetail({
  id,
  onBack,
  onPlan,
  voirCourses,
}: {
  id: string
  onBack: () => void
  onPlan: () => void
  /** Venu d'une tâche de l'accueil : la carte « Liste de courses » s'amène sous les yeux. */
  voirCourses?: boolean
}) {
  const query = useChefBooking(id)
  const versCourses = useRef<HTMLDivElement>(null)
  const charge = query.isSuccess
  useEffect(() => {
    if (voirCourses && charge) versCourses.current?.scrollIntoView({ block: 'start' })
  }, [voirCourses, charge])

  const [fiche, setFiche] = useState<{ dishId: string; nom: string } | null>(null)
  const [courses, setCourses] = useState(false)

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

  if (query.isLoadingError || !query.data) {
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

        {m.request?.state === 'awaiting_chef' && (
          <>
            <RequestAnswer booking={m} />
            <NePlusGarder booking={m} />
          </>
        )}

        {/* ── Une proposition attend le client (15/12) : rien ne bouge avant ── */}
        {m.proposal?.state === 'awaiting' && m.status === 'pending' && (
          <Card className="!border-amber/40 !bg-amber-soft/50">
            <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" aria-hidden />
              Votre proposition attend la réponse du client
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mid">
              Il a jusqu’au {longDate(m.proposal.acceptBy)} à {hour(m.proposal.acceptBy)} pour
              l’accepter. Sans réponse, la proposition tombe et le créneau est libéré.
            </p>
          </Card>
        )}

        {/* ── Un report proposé par le client attend une réponse (17/12) ── */}
        <div className="mb-5 empty:hidden">
          <ReponseReport booking={m} side="chef" autre={m.client?.name ?? 'Le client'} />
        </div>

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
            <Reperes booking={m} />

            <PlanCarte booking={m} onOpen={onPlan} />

            <ASavoir booking={m} />

            <ArtemisRetient booking={m} />

            {(m.allergyConflicts?.length ?? 0) > 0 && <ChefConflicts booking={m} />}

            {/* ── Les plats ───────────────────────────────────────────── */}
            <Card
              title="Plats de la prestation"
              action={
                m.menuFrozen ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy/10 px-2.5 py-1 text-[11px] font-semibold text-navy">
                    Menu figé
                    <InfoPopover label="Pourquoi le menu est-il figé ?">
                      À 3 jours de la prestation, le menu est figé (une session confirmée
                      plus tard garde 24 heures, jusqu’à 12 heures avant) : les plats ne
                      changent plus, sauf un plat à remplacer pour une allergie du client.
                    </InfoPopover>
                  </span>
                ) : (
                  // MajorD 17/12 : le batch cooker change les plats jusqu'au gel.
                  <ModifierPlats booking={m} />
                )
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
                          {bm.portions.toLocaleString('fr-FR')} portion{bm.portions > 1 ? 's' : ''}
                          {bm.recipeVersion != null && ` · recette version ${bm.recipeVersion}`}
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

            {/* ── Conservation et réchauffage, lus dans les recettes (06/12) ── */}
            {(m.meals?.length ?? 0) > 0 && <ConservationCard booking={m} onFiche={setFiche} />}

            {/* ── La liste de courses ─────────────────────────────────── */}
            <div ref={versCourses} className="scroll-mt-24">
              <ShoppingCard
                missionId={m.id}
                groceriesOpen={
                  m.status === 'confirmed' || m.status === 'shopping' || m.status === 'cooking'
                }
                onOpenFull={() => setCourses(true)}
              />
            </div>

            {/* ── Les photos ─────────────────────────────────────────── */}
            {(m.status === 'cooking' ||
              m.status === 'delivered' ||
              m.status === 'completed' ||
              (m.photos?.length ?? 0) > 0) && <PhotosCard booking={m} />}
          </div>

          {/* ── Colonne latérale ─────────────────────────────────────── */}
          <aside className="space-y-5">
            {/* L'étape suivante, la date passée, « Signaler un problème » (06/12). */}
            <EtapeSuivante booking={m} />

            <Documents booking={m} onCourses={() => setCourses(true)} onFiche={setFiche} />

            {/* Déplacer la prestation */}
            <ProposerReport booking={m} side="chef" autre={m.client?.name ?? 'le client'} />

            <Card title="Le client">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy">
                <UserRound className="h-4 w-4 text-amber-ink" aria-hidden />
                {m.client?.name ?? 'Client'}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
                Son foyer et ses préférences vous sont donnés dans la conversation
                de la prestation.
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
          m.client?.name ? `${m.client.name} · ${portions.toLocaleString('fr-FR')} portions` : `${portions.toLocaleString('fr-FR')} portions`
        }
      >
        <div className="p-5 sm:p-6">
          <ShoppingEditor missionId={m.id} />
        </div>
      </DocDialog>

    </ChefPage>
  )
}

/** Les plats de remplacement : mes plats publiés, lus seulement quand il en faut. */
function ChefConflicts({ booking }: { booking: Booking }) {
  const dishes = useDishes()
  const published = (dishes.data ?? []).filter((d) => d.status === 'published')
  const [maintenant] = useState(() => new Date())
  const terminee =
    ['cancelled', 'delivered', 'completed'].includes(booking.status) ||
    new Date(booking.endsAt) <= maintenant
  return (
    <AllergyConflicts booking={booking} side="chef" candidates={published} terminee={terminee} />
  )
}
