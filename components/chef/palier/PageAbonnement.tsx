'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import ChefPage from '@/components/chef/ChefPage'
import { SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useChefSubscription, type ChefSubscription } from '@/lib/api/chef-subscription'

const RETOUR = '/espace-chef/remuneration'

/** Le cadre commun des pages « Changer de palier » et « Résilier mon abonnement ». */
export default function PageAbonnement({
  title,
  subtitle,
  ferme,
  children,
}: {
  title: string
  subtitle: string
  /** Pourquoi la page n'a rien à proposer, le cas échéant. */
  ferme: (sub: ChefSubscription) => string | null
  children: (sub: ChefSubscription) => ReactNode
}) {
  const abonnement = useChefSubscription()
  const raison = abonnement.data && ferme(abonnement.data)

  return (
    <ChefPage title={title} subtitle={subtitle}>
      <Link
        href={RETOUR}
        className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-navy hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Mode de rémunération
      </Link>
      {/* La barre haute ne montre pas le sous-titre sur téléphone. */}
      <p className="mb-4 text-sm leading-relaxed text-ink-mid md:hidden">{subtitle}</p>
      {abonnement.isPending ? (
        <SkeletonGroup className="grid gap-4 md:grid-cols-2">
          <SkeletonCard className="h-44" />
          <SkeletonCard className="h-44" />
        </SkeletonGroup>
      ) : abonnement.isLoadingError ? (
        <div className="card-shell rounded-2xl p-6">
          <p role="alert" className="text-sm text-ink-mid">
            Votre abonnement n’a pas pu s’afficher.
          </p>
          <button onClick={() => abonnement.refetch()} className="btn btn-outline mt-3 text-xs">
            Réessayer
          </button>
        </div>
      ) : raison ? (
        <p className="card-shell rounded-2xl p-6 text-sm leading-relaxed text-ink-mid">{raison}</p>
      ) : (
        children(abonnement.data)
      )}
    </ChefPage>
  )
}
