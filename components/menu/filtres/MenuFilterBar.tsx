'use client'

import { Search, ShoppingBasket } from 'lucide-react'
import { semaineCourte } from '@/lib/api/menus'
import { useDiets, useRegions } from '@/lib/api/referentials'
import type { MenuFilters } from './etat'

export function MenuFilterBar({ filters }: { filters: MenuFilters }) {
  const { query, setQuery, region, setRegion, diets, toggleDiet, shoppingOnly, setShoppingOnly } =
    filters
  const { regions } = useRegions([])
  const dietOptions = useDiets([])

  return (
    <div className="flex flex-wrap items-center gap-3">
      <SemainePicker filters={filters} />

      {/* Recherche et région tiennent sur une ligne : sur mobile, la barre de
          filtres mangeait un quart de l'écran. */}
      <div className="flex w-full items-center gap-2 sm:flex-1">
        <div className="relative min-w-0 flex-1">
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

        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label="Filtrer par région"
          className="input-base w-auto max-w-[45%] shrink-0 py-3 sm:max-w-none"
        >
          <option value="all">Toutes les régions</option>
          {regions.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <div className="-mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {dietOptions.map((d) => {
          const on = diets.includes(d.code)
          return (
            <button
              key={d.code}
              type="button"
              onClick={() => toggleDiet(d.code)}
              aria-pressed={on}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                on ? 'bg-navy text-white' : 'bg-paper text-ink-mid hover:text-navy'
              }`}
            >
              {d.label}
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setShoppingOnly(!shoppingOnly)}
          aria-pressed={shoppingOnly}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
            shoppingOnly ? 'bg-navy text-white' : 'bg-paper text-ink-mid hover:text-navy'
          }`}
        >
          <ShoppingBasket className="h-3.5 w-3.5" aria-hidden /> Courses incluses
        </button>
      </div>
    </div>
  )
}

/**
 * Quelle semaine on regarde.
 *
 * L'écran n'en montrait qu'une, celle en cours, sans jamais le dire. Un
 * visiteur arrivé un vendredi soir voyait donc une carte presque vide — les
 * batch cookers complets d'ici dimanche en sortent — et en concluait qu'il n'y
 * avait personne. Or une session se prépare : c'est la semaine suivante qu'il
 * voulait voir.
 *
 * Le premier bouton reste « Cette semaine » : on ne cache pas ce qui est
 * encore réservable, on cesse seulement d'ouvrir dessus quand elle se termine.
 */
function SemainePicker({ filters }: { filters: MenuFilters }) {
  const { semaine, setSemaine, semaines } = filters

  return (
    <div
      role="group"
      aria-label="Choisir la semaine"
      /* Sa propre ligne : mis bout à bout avec la recherche et la région, il
         repoussait le sélecteur de région hors de l'écran dès 1280 px. */
      className="-mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:w-full sm:px-0 sm:pb-0"
    >
      {semaines.map((lundi, i) => {
        const on = lundi === semaine
        return (
          <button
            key={lundi}
            type="button"
            onClick={() => setSemaine(lundi)}
            aria-pressed={on}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
              on ? 'bg-terra text-white' : 'bg-paper text-ink-mid hover:text-navy'
            }`}
          >
            {i === 0 ? 'Cette semaine' : semaineCourte(lundi)}
          </button>
        )
      })}
    </div>
  )
}
