'use client'

import { MemoireArtemis } from '@/components/client/profil/MemoireArtemis'
import { SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { apiMessage } from '@/lib/api/messages'
import { useTasteMemory } from '@/lib/api/taste-memory'

export default function CeQuArtemisRetientPage() {
  const memoire = useTasteMemory()
  if (memoire.isPending) {
    return (
      <SkeletonGroup className="mx-auto max-w-2xl space-y-4">
        <SkeletonCard className="h-28" />
        <SkeletonCard className="h-64" />
      </SkeletonGroup>
    )
  }
  if (memoire.isLoadingError) {
    return (
      <div className="panel mx-auto max-w-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-navy">La liste n’arrive pas</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-mid">
          {apiMessage(memoire.error, 'Le service n’a pas répondu. Réessayez dans un instant.')}
        </p>
        <button type="button" className="btn btn-outline mt-5" onClick={() => memoire.refetch()}>
          Réessayer
        </button>
      </div>
    )
  }
  return <MemoireArtemis memoire={memoire.data} />
}
