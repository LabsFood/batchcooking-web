'use client'

import { useEffect, useRef } from 'react'
import { Search, X } from 'lucide-react'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   Le champ de recherche des listes (Mes sessions, Prestations, Offres sur-mesure).

   La touche « / » place le curseur dans la recherche, hors d'un champ déjà actif.
   On ne trace que l'usage (une fois par écran), jamais le texte tapé.
   ───────────────────────────────────────────────────────────────────────────── */

export function ChampRecherche({
  valeur,
  changer,
  placeholder,
  ecran,
  className,
}: {
  valeur: string
  changer: (valeur: string) => void
  placeholder: string
  /** Pour l'événement `liste_recherche`. */
  ecran: 'sessions' | 'prestations' | 'offres'
  className?: string
}) {
  const champ = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const cible = e.target as HTMLElement | null
      if (cible?.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      champ.current?.focus()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])

  const cherche = useRef(false)
  const saisir = (texte: string) => {
    if (texte.trim() && !cherche.current) {
      cherche.current = true
      track('liste_recherche', { ecran })
    }
    changer(texte)
  }

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
        aria-hidden
      />
      <input
        ref={champ}
        type="search"
        value={valeur}
        onChange={(e) => saisir(e.target.value)}
        placeholder={placeholder}
        aria-label="Rechercher"
        aria-keyshortcuts="/"
        maxLength={80}
        className="input-base h-11 w-full pl-9 pr-10 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {valeur ? (
        <button
          type="button"
          onClick={() => {
            changer('')
            champ.current?.focus()
          }}
          aria-label="Effacer la recherche"
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-soft hover:bg-cream-soft hover:text-navy"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--line-strong)] px-1.5 text-[11px] font-medium text-ink-soft sm:block"
        >
          /
        </kbd>
      )}
    </div>
  )
}
