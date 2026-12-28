'use client'

import { RotateCw } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useAgendaSummary } from '@/lib/api/agenda'
import { MOIS } from '@/components/chef/agenda/jours'

export function YearView({
  query,
  onOpenMonth,
}: {
  query: ReturnType<typeof useAgendaSummary>
  onOpenMonth: (month: number) => void
}) {
  if (query.isPending) {
    return (
      <SkeletonGroup>
        <SkeletonCard className="grid h-72 grid-cols-3 gap-3 rounded-2xl sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-full rounded-xl" />
          ))}
        </SkeletonCard>
      </SkeletonGroup>
    )
  }
  if (query.isLoadingError) {
    return (
      <Card>
        <p className="text-sm text-ink-mid">Le récapitulatif de l’année n’a pas pu être lu.</p>
        <button onClick={() => query.refetch()} className="btn btn-primary mt-4 text-xs">
          <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
        </button>
      </Card>
    )
  }

  const parMois = new Map((query.data?.months ?? []).map((m) => [m.month, m.prestations]))
  const max = Math.max(1, ...[...parMois.values()])

  return (
    <Card title={`Prestations en ${query.data?.year ?? ''}`}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {MOIS.map((nom, i) => {
          const n = parMois.get(i + 1) ?? 0
          return (
            <li key={nom}>
              <button
                onClick={() => onOpenMonth(i + 1)}
                className="w-full rounded-2xl bg-cream-soft p-3 text-left transition-colors hover:bg-cream-deep"
              >
                <p className="text-xs uppercase tracking-wide text-ink-soft">{nom}</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-navy">
                  {n}
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full rounded-full bg-amber"
                    style={{ width: `${(n / max) * 100}%` }}
                  />
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
        Les prestations annulées ne sont pas comptées.
      </p>
    </Card>
  )
}
