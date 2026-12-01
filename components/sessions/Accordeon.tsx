'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   Une ligne repliable (Offres sur-mesure, refonte du 01/12).

   Repliée, la ligne dit l'essentiel et porte l'action principale ; dépliée, elle
   montre le reste. Une seule ouverte à la fois (l'état vit dans la page), et elle
   se referme sur un clic ailleurs dans la page ou avec Échap.

   Le chevron est le vrai bouton (`aria-expanded`, `aria-controls`) ; un clic sur
   l'en-tête fait la même chose pour la souris. Les boutons de l'en-tête gardent
   leur propre clic.
   ───────────────────────────────────────────────────────────────────────────── */

export function Accordeon({
  ouvert,
  basculer,
  fermer,
  entete,
  actions,
  children,
  accent,
}: {
  ouvert: boolean
  basculer: () => void
  fermer: () => void
  /** Titre, statut, ligne d'infos : ce qu'on lit replié. */
  entete: ReactNode
  /** L'action principale, visible repliée. */
  actions?: ReactNode
  children: ReactNode
  /** Un liseré ambre : la ligne attend une réponse. */
  accent?: boolean
}) {
  const ligne = useRef<HTMLLIElement>(null)
  const corps = useId()

  useEffect(() => {
    if (!ouvert) return
    const ailleurs = (e: PointerEvent) => {
      const cible = e.target as Node | null
      if (!cible || ligne.current?.contains(cible)) return
      // Un menu ou une fenêtre ouverts depuis la ligne vivent dans un portail : on les laisse.
      if (cible instanceof Element && cible.closest('[role="dialog"], [role="listbox"], [role="menu"]')) return
      fermer()
    }
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer()
    }
    document.addEventListener('pointerdown', ailleurs)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('pointerdown', ailleurs)
      document.removeEventListener('keydown', echap)
    }
  }, [ouvert, fermer])

  return (
    <li
      ref={ligne}
      className={cn(
        'transition-colors',
        ouvert && 'bg-[#FDFDFE] shadow-[inset_3px_0_0_var(--navy)]',
        !ouvert && accent && 'shadow-[inset_3px_0_0_var(--amber)]',
      )}
    >
      <div
        onClick={(e) => {
          if ((e.target as Element).closest('a, button, input, textarea, select')) return
          basculer()
        }}
        className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-cream-soft/60 lg:px-5"
      >
        <div className="min-w-0 flex-1 basis-72">{entete}</div>
        <div className="ml-auto flex items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={basculer}
            aria-expanded={ouvert}
            aria-controls={corps}
            aria-label={ouvert ? 'Replier' : 'Voir le détail'}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-mid transition-colors hover:bg-cream-soft hover:text-navy',
              ouvert && 'bg-cream-soft',
            )}
          >
            <ChevronDown
              className={cn('h-4 w-4 transition-transform duration-150', ouvert && 'rotate-180')}
              aria-hidden
            />
          </button>
        </div>
      </div>
      <div id={corps} hidden={!ouvert} className="px-4 pb-4 lg:px-5">
        {ouvert && children}
      </div>
    </li>
  )
}
