import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Le même mot partout où Artemis a préparé quelque chose qu'une personne relit et décide. */
export function PrepareParArtemis({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber-ink',
        className,
      )}
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden />
      Préparé par Artemis
    </p>
  )
}
