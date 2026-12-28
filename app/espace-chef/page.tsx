'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import InvitationInstaller from '@/components/shared/installation/InvitationInstaller'
import ChefPage from '@/components/chef/ChefPage'
import { useChefApplication, useChefDocuments } from '@/lib/api/chef-documents'
import { useChefOnboarding, useMeProfile } from '@/lib/api/me-profile'
import type { ChefProfile } from '@/lib/api/types'
import PresenceCarte from '@/components/chef/PresenceCarte'
import MiseEnRoute from '@/components/chef/MiseEnRoute'
import { Aujourdhui } from '@/components/chef/accueil/Aujourdhui'
import { DossierCard } from '@/components/chef/accueil/DossierCard'
import { ProchainePrestation } from '@/components/chef/accueil/ProchainePrestation'
import { RevenusCarte } from '@/components/chef/accueil/RevenusCarte'
import { Semaine } from '@/components/chef/accueil/Semaine'
import { SessionProche } from '@/components/chef/accueil/SessionProche'
import { isBookingOpen, useAllChefBookings } from '@/lib/api/bookings'
import { useChefToday } from '@/lib/api/chef-assistant'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { aParis } from '@/lib/time'

/* ─────────────────────────────────────────────────────────────────────────────
   Accueil batch cooker.

   Ce qui bloque d'abord (la vitrine hors ligne, une pièce du dossier), puis ce
   qu'il y a à faire aujourd'hui, rassemblé par Artemis (MajorD, 22/12), puis ce
   qui arrive : le plan de la session quand elle est là, la prochaine prestation
   sinon. Enfin la semaine et ce que ça rapporte.

   Les chiffres viennent des mêmes routes que les écrans qu'ils résument.
   ───────────────────────────────────────────────────────────────────────────── */

export default function ChefHomePage() {
  /* Une seule lecture de l'heure, au montage : comparer des dates pendant le
     rendu avec `Date.now()` rendrait l'écran impur. */
  const [maintenant] = useState(() => new Date())
  const dossier = useChefDocuments()
  const application = useChefApplication()
  const profil = useMeProfile()

  /*
   * `disabled` veut dire deux choses que l'API ne distingue pas : mis hors
   * ligne par sanction, ou tout juste approuvé et pas encore publié —
   * approuver vérifie le batch cooker sans le rendre réservable. Le profil
   * tranche, et évite d'annoncer une sanction à quelqu'un qu'on vient
   * d'accepter.
   */
  const moi =
    profil.data?.profileType === 'chef' ? (profil.data.profile as ChefProfile | null) : null
  const attendMiseEnLigne =
    dossier.data?.dossierStatus === 'disabled' &&
    (moi?.isVerified === true || application.data?.status === 'approved') &&
    moi?.isActive !== true

  // La mise en route dit déjà « approuvé, pas encore en ligne », étapes à l'appui.
  const miseEnRoute = useChefOnboarding()
  const miseEnRouteVisible = miseEnRoute.data?.verified === true && !miseEnRoute.data.online

  const jour = useChefToday()
  const bookings = useAllChefBookings()
  const prestations = bookings.data ?? []
  const aVenir = prestations
    .filter((b) => isBookingOpen(b) && new Date(b.startsAt) >= maintenant)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const prochaine = aVenir[0] ?? null
  const session = jour.data?.session ?? null

  const prenom = (profil.data?.user.fullName ?? '').split(' ')[0]

  return (
    <ChefPage
      title={prenom ? `Bonjour ${prenom}` : 'Accueil'}
      subtitle="Ce qui attend, ce qui arrive, ce qui est entré."
    >
      <div className="space-y-6">
        {/* « Pourquoi je n'apparais plus ? » — avant tout le reste. */}
        <PresenceCarte />

        {/* État du dossier — la seule chose qui puisse bloquer une prestation */}
        {!(attendMiseEnLigne && miseEnRouteVisible) && (
          <DossierCard
            status={dossier.data?.dossierStatus}
            documents={dossier.data?.documents ?? []}
            loading={dossier.isPending}
            attendMiseEnLigne={attendMiseEnLigne}
          />
        )}

        {/* Approuvé, pas encore en ligne : ce qu'il reste pour être réservable. */}
        <MiseEnRoute />

        {/* Un candidat n'a encore ni client ni tâche : son dossier est au-dessus. */}
        {moi?.isVerified !== false && (
          <Aujourdhui
            taches={jour.data?.tasks ?? []}
            maintenant={maintenant}
            chargement={jour.isPending}
            erreur={jour.isLoadingError}
            reessayer={() => jour.refetch()}
          />
        )}

        {/* ── Ce qui arrive ───────────────────────────────────────────── */}
        {session ? (
          <SessionProche session={session} maintenant={maintenant} />
        ) : (
          <section className="overflow-hidden rounded-3xl bg-navy text-white">
            {bookings.isPending || jour.isPending ? (
              <SkeletonGroup className="p-6 lg:p-8">
                <Skeleton className="h-6 w-44 bg-white/10" />
                <Skeleton className="mt-4 h-10 w-3/4 bg-white/10" />
                <Skeleton className="mt-4 h-5 w-2/3 bg-white/10" />
                <Skeleton className="mt-6 h-8 w-full max-w-md rounded-full bg-white/10" />
              </SkeletonGroup>
            ) : prochaine ? (
              <ProchainePrestation b={prochaine} maintenant={maintenant} />
            ) : (
              <div className="p-6 lg:p-10">
                <h2 className="text-sm font-semibold text-white/70">Aucune prestation planifiée</h2>
                <p className="mt-3 max-w-xl font-display text-3xl font-bold leading-tight lg:text-[2.5rem]">
                  Votre agenda est libre
                </p>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
                  Les clients réservent sur vos créneaux ouverts. Plus vous en ouvrez, plus
                  votre carte apparaît.
                </p>
                <Link href="/espace-chef/agenda" className="btn btn-amber mt-7">
                  Ouvrir des créneaux
                  <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
                </Link>
              </div>
            )}
          </section>
        )}

        {moi?.isVerified && <InvitationInstaller />}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Semaine prestations={prestations} maintenant={maintenant} loading={bookings.isPending} />
          </div>
          <aside>
            <RevenusCarte
              prestations={prestations}
              aVenir={aVenir.length}
              annee={aParis(maintenant).getFullYear()}
              chargement={bookings.isPending}
            />
          </aside>
        </div>
      </div>
    </ChefPage>
  )
}
