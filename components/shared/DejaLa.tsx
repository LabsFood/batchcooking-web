import type { ReactNode } from 'react'
import type { MissionLine } from '@/lib/api/bookings'
import { displayQuantity } from '@/lib/recipe-fields'
import { InfoPopover } from './InfoPopover'

/** Les produits que le client a déjà, à part des achats : la même carte des deux côtés. */
export function DejaLa({
  titre,
  aide,
  lignes,
  children,
}: {
  titre: string
  aide: string
  lignes: MissionLine[]
  children: ReactNode
}) {
  if (lignes.length === 0) return null
  return (
    <section className="mt-5 rounded-xl bg-mint/40 px-4 py-3">
      <p className="mb-1 flex items-center gap-1 text-sm font-semibold text-navy">
        {titre}
        <InfoPopover label={aide}>{children}</InfoPopover>
      </p>
      <ul>
        {lignes.map((l) => (
          <li
            key={`${l.name}|${l.unit}`}
            className="flex justify-between gap-3 py-1.5 text-sm text-ink-mid"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{l.name}</span>
            <span className="shrink-0 text-xs tabular-nums text-ink-soft">
              {displayQuantity(l.qty, l.unit)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
