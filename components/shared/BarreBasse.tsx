import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Collée au-dessus de la navigation du téléphone, comme le total de la réservation. */
export function BarreBasse({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 -mb-14 mt-6 border-t border-[var(--line)] bg-paper px-4 pb-4 pt-3 shadow-[0_-8px_24px_-16px_rgba(31,42,55,0.3)] sm:-mx-6 sm:px-6 lg:hidden',
        className,
      )}
    >
      {children}
    </div>
  )
}
