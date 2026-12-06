import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

/**
 * Le titre d'une carte de la page de commande : une pastille ambrée de 32 px,
 * le titre, et à droite ce qui le précise (allergies vérifiées, qui fait les
 * courses). Les mêmes pastilles que le récapitulatif de la réservation.
 */
export function TitreCarte({
  Icon,
  children,
  extra,
  as: Balise = 'h3',
}: {
  Icon: LucideIcon
  children: ReactNode
  extra?: ReactNode
  as?: 'h3' | 'h4'
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <Balise className="flex min-w-0 items-center gap-3 font-display text-[17px] font-bold leading-tight text-navy">
        <span
          aria-hidden
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-amber text-navy"
        >
          <Icon className="h-4 w-4" strokeWidth={1.9} />
        </span>
        {children}
      </Balise>
      {extra && <span className="ml-auto flex flex-wrap items-center gap-2">{extra}</span>}
    </div>
  )
}
