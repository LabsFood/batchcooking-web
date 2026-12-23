'use client'

import { Card } from '@/components/chef/ChefPage'
import { feux } from '@/components/chef/accueil/SessionProche'
import type { Booking } from '@/lib/api/bookings'
import { useSessionPlan } from '@/lib/api/chef-assistant'
import { dureeDite, heureDite } from '@/lib/chef/moments'

/** Tant qu'il reste à cuisiner : la durée prévue, et la porte du plan complet. */
export function PlanCarte({ booking, onOpen }: { booking: Booking; onOpen: () => void }) {
  const aCuisiner =
    ['confirmed', 'shopping', 'cooking'].includes(booking.status) &&
    (booking.meals?.length ?? 0) > 0
  const plan = useSessionPlan(booking.id, aCuisiner).data
  if (!aCuisiner || !plan || plan.rows.length === 0) return null

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-navy">Plan de session</h2>
          <p className="mt-0.5 text-sm tabular-nums text-ink-mid">
            {[
              `Environ ${dureeDite(plan.minutes)}`,
              `fin vers ${heureDite(plan.endsAt)}`,
              feux(plan),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <button type="button" onClick={onOpen} className="btn btn-outline">
          Voir le plan
        </button>
      </div>
    </Card>
  )
}
