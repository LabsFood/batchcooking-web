'use client'

import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Des étoiles pleines, en lecture : la note dite aussi en toutes lettres. */
export function Stars({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} sur 5`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn(cls, n <= rating ? 'fill-amber text-amber' : 'fill-cream-deep text-cream-deep')}
        />
      ))}
    </span>
  )
}

const LABEL = ['', 'Décevant', 'Moyen', 'Bien', 'Très bien', 'Excellent']

/** La saisie d'une note : cinq boutons radio, au clavier comme au doigt. */
export function StarsInput({
  value,
  onChange,
}: {
  value: number
  onChange: (rating: number) => void
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Votre note" className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} sur 5, ${LABEL[n].toLowerCase()}`}
            onClick={() => onChange(n)}
            className="rounded-md p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
          >
            <Star
              aria-hidden
              className={cn(
                'h-8 w-8 transition-colors',
                n <= value ? 'fill-amber text-amber' : 'fill-cream-deep text-cream-deep hover:fill-amber/40',
              )}
            />
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-soft" aria-live="polite">
        {value > 0 ? `${value} sur 5 · ${LABEL[value]}` : 'Choisissez une note de 1 à 5.'}
      </p>
    </div>
  )
}
