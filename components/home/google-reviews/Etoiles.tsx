import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Les étoiles d'une note Google (une demi-note s'arrondit à l'étoile la plus proche). */
export function Etoiles({ note, className }: { note?: number; className?: string }) {
  if (note == null) return null
  const pleines = Math.round(note)
  return (
    <span className={cn('flex gap-0.5', className)} role="img" aria-label={`Note : ${note} sur 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn('h-4 w-4', i < pleines ? 'fill-amber text-amber' : 'text-ink-soft/30')}
        />
      ))}
    </span>
  )
}
