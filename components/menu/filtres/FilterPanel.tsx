'use client'

import { useId, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useDiets, useRegions } from '@/lib/api/referentials'
import { type MenuFilters, nbFiltres } from './etat'
import { PeriodeCalendrier } from './PeriodeCalendrier'
import { CASE, LIGNE_CASE } from './styles'

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="min-w-0">
      <p id={id} className="mb-3 text-sm font-semibold text-navy">
        {title}
      </p>
      {children}
    </div>
  )
}

function FilterPanel({ filters }: { filters: MenuFilters }) {
  const { query, setQuery, region, setRegion, diets, toggleDiet, shoppingOnly, setShoppingOnly } =
    filters
  const { regions } = useRegions([])
  const dietOptions = useDiets([])

  return (
    /* Un filet entre chaque groupe, et de l'air de part et d'autre : la colonne
       se lit comme une suite de questions, pas comme un formulaire tassé. */
    <div className="divide-y divide-[rgba(31,42,55,0.08)] [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 [&>*]:py-6">
      <FilterGroup title="Dates">
        <PeriodeCalendrier filters={filters} />
      </FilterGroup>

      <FilterGroup title="Recherche">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Un batch cooker, une ville, un plat…"
            aria-label="Rechercher un batch cooker, une ville ou un plat"
            className="input-base py-3 pl-11"
          />
        </div>
      </FilterGroup>

      <FilterGroup title="Région">
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label="Filtrer par région"
          className="input-base w-full py-3"
        >
          <option value="all">Toutes les régions</option>
          {regions.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      </FilterGroup>

      {dietOptions.length > 0 && (
        <FilterGroup title="Régime alimentaire">
          <ul className="space-y-1.5">
            {dietOptions.map((d) => (
              <li key={d.code}>
                <label className={LIGNE_CASE}>
                  <input
                    type="checkbox"
                    checked={diets.includes(d.code)}
                    onChange={() => toggleDiet(d.code)}
                    className={CASE}
                  />
                  {d.label}
                </label>
              </li>
            ))}
          </ul>
        </FilterGroup>
      )}

      <FilterGroup title="Courses">
        <label className={LIGNE_CASE}>
          <input
            type="checkbox"
            checked={shoppingOnly}
            onChange={() => setShoppingOnly(!shoppingOnly)}
            className={CASE}
          />
          Courses incluses
        </label>
      </FilterGroup>
    </div>
  )
}

/** Le bouton qui ouvre le tiroir de filtres sur mobile, avec le nombre de filtres posés. */
export function MenuFilterButton({
  filters,
  onClick,
  className,
}: {
  filters: MenuFilters
  onClick: () => void
  className?: string
}) {
  const n = nbFiltres(filters)
  return (
    <button type="button" onClick={onClick} className={className}>
      <SlidersHorizontal className="h-4 w-4" aria-hidden />
      Filtrer les cartes
      {n > 0 && (
        <span className="rounded-full bg-terra px-1.5 text-xs font-bold text-white">{n}</span>
      )}
    </button>
  )
}

/** Les mêmes filtres, dans un tiroir : sur mobile, la colonne n'a pas sa place. */
export function MenuFilterDrawer({
  filters,
  open,
  onOpenChange,
}: {
  filters: MenuFilters
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const n = filters.menus.length
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-navy-deep/70 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:[animation-duration:120ms]" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(22rem,92vw)] flex-col bg-cream focus:outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=closed]:[animation-duration:120ms]">
          <header className="flex items-center justify-between gap-3 border-b border-[rgba(31,42,55,0.08)] bg-paper px-5 py-4">
            <div>
              <Dialog.Title className="font-display text-lg font-bold text-navy">
                Filtrer les cartes
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                Dates, recherche, région, régime alimentaire et courses.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Fermer les filtres"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-mid hover:bg-cream-soft hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
            <FilterPanel filters={filters} />
          </div>

          <footer className="flex items-center gap-3 border-t border-[rgba(31,42,55,0.08)] bg-paper px-5 py-4">
            {filters.active && (
              <button type="button" onClick={filters.reset} className="btn btn-outline px-4 py-2.5 text-xs">
                Effacer
              </button>
            )}
            <Dialog.Close className="btn btn-navy flex-1 px-4 py-2.5 text-xs">
              {filters.isPending
                ? 'Voir les cartes'
                : n === 0
                  ? 'Fermer'
                  : `Voir ${n} carte${n > 1 ? 's' : ''}`}
            </Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
