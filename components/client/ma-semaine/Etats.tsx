'use client'

import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { apiMessage } from '@/lib/api/messages'

/** La forme du menu, pendant qu'il arrive : les réglages, puis trois plats. */
export function MenuSkeleton() {
  return (
    <SkeletonGroup className="space-y-4 lg:max-w-[calc(100%-22rem)]">
      <Skeleton className="h-6 w-72 max-w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-20 rounded-full" />
        <Skeleton className="h-10 w-28 rounded-full" />
        <Skeleton className="h-10 w-28 rounded-full" />
      </div>
      <SkeletonCard className="h-[4.5rem]" />
      {[0, 1, 2].map((i) => (
        <SkeletonCard key={i} className="h-36" />
      ))}
    </SkeletonGroup>
  )
}

export function MenuErreur({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="panel mx-auto max-w-xl p-8 text-center">
      <h2 className="font-display text-xl font-bold text-navy">Votre menu n’arrive pas</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-mid">
        {apiMessage(error, 'Le service n’a pas répondu. Réessayez dans un instant.')}
      </p>
      <button type="button" className="btn btn-outline mt-5" onClick={onRetry}>
        Réessayer
      </button>
    </div>
  )
}
