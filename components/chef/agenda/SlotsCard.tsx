'use client'

import { useState } from 'react'
import { Clock } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { SlotPicker } from '@/components/shared/TimeField'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { aParis, durationLabel } from '@/lib/time'
import { dayKey, useOwnSlots } from '@/lib/api/agenda'
import { addDays } from '@/components/chef/agenda/jours'

const DUREES = [120, 180, 240, 300]

/**
 * La même route que le public (`GET /chef/availability/slots`), sur la journée
 * ouverte. C'est la seule façon de vérifier qu'un horaire produit vraiment des
 * créneaux : une semaine type pleine dont tout est bloqué ne se voit pas
 * autrement.
 */
export function SlotsCard({ date }: { date: Date }) {
  const [duree, setDuree] = useState(180)
  // Une journée passée ne se réserve plus : l'API la refuse (422), on ne la demande pas.
  const passe = dayKey(date) < dayKey(aParis())
  const query = useOwnSlots(
    passe ? undefined : dayKey(date),
    passe ? undefined : dayKey(addDays(date, 1)),
    duree,
  )
  const jourLabel = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

  if (passe) {
    return (
      <Card title="Ce qu’un client voit">
        <p className="flex items-start gap-2 rounded-xl bg-cream-soft px-3 py-2.5 text-[12px] leading-relaxed text-ink-mid">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
          <span>
            Le <strong className="font-semibold text-navy">{jourLabel}</strong> est passé : plus
            aucun client ne peut le réserver.
          </span>
        </p>
      </Card>
    )
  }

  return (
    <Card title="Ce qu’un client voit">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Les créneaux réservables le{' '}
        <strong className="font-semibold text-navy">{jourLabel}</strong>{' '}
        pour une prestation de {durationLabel(duree)}.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {DUREES.map((d) => (
          <button
            key={d}
            onClick={() => setDuree(d)}
            aria-pressed={duree === d}
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
              duree === d
                ? 'border-navy bg-navy text-white'
                : 'border-[rgba(31,42,55,0.12)] text-ink-mid hover:border-navy hover:text-navy'
            }`}
          >
            {durationLabel(d)}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {query.isPending ? (
          <SkeletonGroup className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[2.125rem] w-16 rounded-full" />
            ))}
          </SkeletonGroup>
        ) : query.isLoadingError ? (
          <p className="text-[12px] text-ink-soft">
            Les créneaux n’ont pas pu être lus.{' '}
            <button onClick={() => query.refetch()} className="font-semibold underline">
              Réessayer
            </button>
          </p>
        ) : query.data?.scheduled === false ? (
          <p className="text-[12px] text-amber-ink">
            Aucun horaire posé : rien n’est proposé, quelle que soit la durée.
          </p>
        ) : (
          <SlotPicker
            slots={query.data?.slots ?? []}
            empty="Aucun créneau de cette durée ce jour-là : la journée est fermée, prise, ou trop courte."
          />
        )}
      </div>
    </Card>
  )
}
