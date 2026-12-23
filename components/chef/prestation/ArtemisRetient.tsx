'use client'

import { Card } from '@/components/chef/ChefPage'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import type { Booking } from '@/lib/api/bookings'
import { useClientTastes } from '@/lib/api/chef-assistant'

/**
 * Les goûts de ce client, sur sa prestation seulement : pas de liste de clients. L'API
 * ne rend rien sans son accord, ni une fois la prestation terminée.
 */
export function ArtemisRetient({ booking }: { booking: Booking }) {
  const { data } = useClientTastes(booking.id)
  const { visibles, ...pages } = useParCinq(data?.notes ?? [])
  if (!data?.shared || data.notes.length === 0) return null
  const prenom = booking.client?.name?.trim().split(/\s+/)[0] ?? 'ce client'

  return (
    <Card>
      <h2 className="mb-2 flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        Ce qu’Artemis retient
        <InfoPopover label="D’où viennent ces notes ?">
          Des messages, des avis et du mémo de {prenom}, avec son accord. Ce sont des goûts,
          jamais des allergies : celles-ci restent dans « Ce qu’il faut savoir ».
        </InfoPopover>
      </h2>
      <ul className="divide-y divide-[var(--line)]">
        {visibles.map((note) => (
          <li key={note.id} className="py-2.5">
            <p className="text-sm font-semibold text-navy">{note.label}</p>
            <p className="text-[13px] text-ink-mid">{note.from}</p>
          </li>
        ))}
      </ul>
      <Pages {...pages} label="notes" />
      <p className="mt-2 border-t border-[var(--line)] pt-3 text-[13px] leading-relaxed text-ink-mid">
        Visible seulement pendant vos prestations avec {prenom}, et seulement avec son accord.
        Jamais ses coordonnées.
      </p>
    </Card>
  )
}
