'use client'

import { MonFrigo } from '@/components/client/frigo/MonFrigo'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useFridge } from '@/lib/api/household'
import { apiMessage } from '@/lib/api/messages'

/** « Mon frigo » : ce qu'il reste à manger, jusqu'à quand, et comment le réchauffer. */
export default function MonFrigoPage() {
  const frigo = useFridge()
  if (frigo.isPending) {
    return (
      <SkeletonGroup className="space-y-4">
        <Skeleton className="h-8 w-52 rounded-full" />
        <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
          <SkeletonCard className="h-52" />
          <SkeletonCard className="h-52" />
        </div>
      </SkeletonGroup>
    )
  }
  if (frigo.isLoadingError) {
    return (
      <div className="panel mx-auto max-w-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-navy">Votre frigo n’arrive pas</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-mid">
          {apiMessage(frigo.error, 'Le service n’a pas répondu. Réessayez dans un instant.')}
        </p>
        <button type="button" className="btn btn-outline mt-5" onClick={() => frigo.refetch()}>
          Réessayer
        </button>
      </div>
    )
  }
  return <MonFrigo fridge={frigo.data} />
}
