'use client'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { ARRIVEE_HEURES, ARRIVEE_MINUTES } from '@/lib/api/quotes'
import { cn } from '@/lib/utils'

/**
 * L'heure d'arrivée du batch cooker, sur une demande ou une offre sur-mesure (MajorD,
 * 30/12) : une liste d'heures, une liste de quarts d'heure. `value` vaut `HH:MM`, ou `''`
 * tant que l'heure n'est pas choisie ; les minutes attendent l'heure.
 */
export default function HeureArrivee({
  id,
  label = 'Heure d’arrivée',
  value,
  onChange,
  className,
}: {
  id: string
  label?: string
  value: string
  onChange: (hhmm: string) => void
  className?: string
}) {
  const [heure, minutes = '00'] = value ? value.split(':') : ['']
  return (
    <div role="group" aria-labelledby={`${id}-titre`} className={className}>
      <p className="mb-2 flex items-center gap-1 text-sm font-semibold text-navy">
        <span id={`${id}-titre`}>{label}</span>
        <InfoPopover label="Combien de temps dure la prestation ?">
          Le batch cooker arrive à cette heure et reste environ 4 heures.
        </InfoPopover>
      </p>
      <div className="flex items-center gap-2">
        <select
          id={`${id}-heure`}
          aria-label="Heure"
          value={heure}
          onChange={(e) => onChange(`${e.target.value}:${minutes}`)}
          className={cn('input-base max-w-[7.5rem] tabular-nums', !heure && 'text-ink-soft')}
        >
          <option value="" disabled>
            Heure
          </option>
          {ARRIVEE_HEURES.map((h) => (
            <option key={h} value={h}>
              {Number(h)} h
            </option>
          ))}
        </select>
        <select
          aria-label="Minutes"
          value={minutes}
          disabled={!heure}
          onChange={(e) => onChange(`${heure}:${e.target.value}`)}
          className="input-base max-w-[7.5rem] tabular-nums disabled:opacity-60"
        >
          {ARRIVEE_MINUTES.map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
