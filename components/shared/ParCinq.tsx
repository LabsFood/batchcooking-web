'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const PAR_PAGE = 5

/** Une liste au plus cinq par cinq (règle des cartes) : la page montrée, et de quoi en changer. */
export function useParCinq<T>(items: T[]) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(items.length / PAR_PAGE))
  // La liste a raccourci : on reste sur une page qui existe.
  const ici = Math.min(page, pages - 1)
  return {
    visibles: items.slice(ici * PAR_PAGE, (ici + 1) * PAR_PAGE),
    page: ici,
    pages,
    setPage,
  }
}

export function Pages({
  page,
  pages,
  setPage,
  label,
}: {
  page: number
  pages: number
  setPage: (page: number) => void
  /** Ce qui défile : « plats retirés ». */
  label: string
}) {
  if (pages < 2) return null
  const bouton =
    'flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line-strong)] bg-paper text-navy transition-colors hover:bg-cream-soft disabled:opacity-40'
  return (
    <nav aria-label={`Pages : ${label}`} className="flex items-center justify-center gap-3 pt-1">
      <button
        type="button"
        className={bouton}
        disabled={page === 0}
        onClick={() => setPage(page - 1)}
        aria-label="Page précédente"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </button>
      <span className="text-[13px] tabular-nums text-ink-mid">
        {page + 1} sur {pages}
      </span>
      <button
        type="button"
        className={bouton}
        disabled={page === pages - 1}
        onClick={() => setPage(page + 1)}
        aria-label="Page suivante"
      >
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  )
}
