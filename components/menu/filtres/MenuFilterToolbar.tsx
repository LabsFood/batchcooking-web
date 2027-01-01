'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  MapPin,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
} from 'lucide-react'
import { moisLabel, weekLabel } from '@/lib/api/menus'
import { useDiets, useRegions } from '@/lib/api/referentials'
import { cn } from '@/lib/utils'
import { CASE, LIGNE_CASE, OUTIL, OUTIL_ACTIF, OUTIL_REPOS } from './styles'
import { bornes, type MenuFilters } from './etat'
import { PeriodeCalendrier } from './PeriodeDifferee'
import { useHydrated } from '@/lib/use-hydrated'
import { dayKey } from '@/lib/time'

/**
 * Un bouton de la barre qui déplie un panneau dessous : le calendrier, les
 * régimes. Il se referme au clic dehors et à Échap, et rend alors le focus au
 * bouton. Pas une liste de menu : le panneau contient des contrôles (un
 * calendrier, des cases), on y navigue à la tabulation.
 */
function Deroulant({
  label,
  icon,
  actif,
  compte,
  titre,
  children,
}: {
  label: ReactNode
  icon: ReactNode
  actif?: boolean
  compte?: number
  /** Ce que contient le panneau, pour un lecteur d'écran. */
  titre: string
  children: (fermer: () => void) => ReactNode
}) {
  const [ouvert, setOuvert] = useState(false)
  const racine = useRef<HTMLDivElement>(null)
  const id = useId()
  const boutonId = `${id}-bouton`
  // Le focus revient au bouton par son id : la fonction passe au panneau
  // pendant le rendu, elle ne doit pas lire de ref.
  const rendreFocus = () => document.getElementById(boutonId)?.focus()

  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false)
    }
    const echap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOuvert(false)
      document.getElementById(boutonId)?.focus()
    }
    document.addEventListener('pointerdown', dehors)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('pointerdown', dehors)
      document.removeEventListener('keydown', echap)
    }
  }, [ouvert, boutonId])

  const fermer = () => {
    setOuvert(false)
    rendreFocus()
  }

  return (
    <div ref={racine} className="relative">
      <button
        id={boutonId}
        type="button"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert((o) => !o)}
        className={cn(OUTIL, actif || ouvert ? OUTIL_ACTIF : OUTIL_REPOS)}
      >
        {icon}
        {label}
        {!!compte && (
          <span className="rounded-full bg-amber px-1.5 text-xs font-bold tabular-nums text-navy">
            {compte}
          </span>
        )}
        <ChevronDown
          className={cn('h-4 w-4 text-ink-soft transition-transform duration-150', ouvert && 'rotate-180')}
          aria-hidden
        />
      </button>
      {ouvert && (
        <div
          id={id}
          role="dialog"
          aria-label={titre}
          className="absolute left-0 top-full z-30 mt-2 rounded-2xl border border-[var(--line)] bg-paper p-5 shadow-[var(--shadow-pop)]"
        >
          {children(fermer)}
        </div>
      )}
    </div>
  )
}

/**
 * Les filtres en une barre, au-dessus des cartes, à partir de `lg`.
 *
 * En colonne, ils prenaient un tiers de la largeur pour un calendrier qu'on
 * touche une fois : les cartes, elles, se serraient à deux. En barre, la
 * période et les régimes se déplient à la demande, la recherche et la région
 * restent sous la main, et les cartes reprennent toute la largeur.
 * Sous `lg`, le tiroir reste : une barre de six contrôles ne tient pas.
 */
export function MenuFilterToolbar({
  filters,
  className,
}: {
  filters: MenuFilters
  className?: string
}) {
  const { query, setQuery, region, setRegion, diets, toggleDiet, shoppingOnly, setShoppingOnly } =
    filters
  const { regions } = useRegions([])
  const dietOptions = useDiets([])

  // La semaine dépend du jour : pas dans le HTML figé au build (voir useHydrated).
  const hydrate = useHydrated()
  const { from, to } = bornes(filters.semaine)
  const periode =
    filters.mode === 'mois'
      ? `Tout ${moisLabel(filters.mois)}`
      : // « Du 23 au 29 novembre » : le titre des résultats dit déjà « Semaine ».
        weekLabel({ start: dayKey(from), end: dayKey(to) })

  return (
    <div
      role="search"
      aria-label="Filtrer les cartes"
      className={cn(
        'flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-paper p-2.5 shadow-[var(--shadow-card)]',
        className,
      )}
    >
      <Deroulant
        titre="Choisir la période"
        icon={<CalendarDays className="h-4 w-4 text-amber-deep" aria-hidden />}
        label={
          hydrate ? (
            <span className="cap-first">{periode}</span>
          ) : (
            <span aria-hidden className="inline-block h-4 w-28 animate-pulse rounded-md bg-cream-deep align-middle motion-reduce:animate-none" />
          )
        }
      >
        {(fermer) => (
          <div className="w-[19rem]">
            {/* Choisir une semaine ou un mois referme le panneau : c'est fait. */}
            <PeriodeCalendrier
              filters={{
                ...filters,
                setSemaine: (v) => {
                  filters.setSemaine(v)
                  fermer()
                },
                setMois: (v) => {
                  filters.setMois(v)
                  fermer()
                },
              }}
            />
          </div>
        )}
      </Deroulant>

      {/* Sous 1400 px, la barre ne tient pas sur une ligne : la recherche passe
          dessous, sur toute la largeur, plutôt qu'un bouton orphelin. */}
      <div className="relative order-last min-w-[11rem] flex-1 basis-full min-[1400px]:order-none min-[1400px]:basis-0">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Un batch cooker, une ville, un plat…"
          aria-label="Rechercher un batch cooker, une ville ou un plat"
          className="h-11 w-full rounded-xl border border-[var(--line)] bg-cream-soft/50 pl-10 pr-3 text-sm text-navy placeholder:text-ink-soft focus:border-amber focus:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-amber/40"
        />
      </div>

      <div className="relative">
        <MapPin
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-deep"
          aria-hidden
        />
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label="Filtrer par région"
          className={cn(OUTIL, 'max-w-[13rem] appearance-none truncate pl-10 pr-9', region !== 'all' ? OUTIL_ACTIF : OUTIL_REPOS)}
        >
          <option value="all">Toutes les régions</option>
          {regions.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          aria-hidden
        />
      </div>

      {dietOptions.length > 0 && (
        <Deroulant
          titre="Régime alimentaire"
          icon={<SlidersHorizontal className="h-4 w-4 text-amber-deep" aria-hidden />}
          label="Régimes"
          actif={diets.length > 0}
          compte={diets.length}
        >
          {() => (
            <ul className="w-56 space-y-1">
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
          )}
        </Deroulant>
      )}

      <button
        type="button"
        onClick={() => setShoppingOnly(!shoppingOnly)}
        aria-pressed={shoppingOnly}
        className={cn(OUTIL, shoppingOnly ? OUTIL_ACTIF : OUTIL_REPOS)}
      >
        <ShoppingBasket className="h-4 w-4 text-amber-deep" aria-hidden />
        Courses incluses
        {shoppingOnly && <Check className="h-4 w-4" aria-hidden />}
      </button>

      {filters.active && (
        <button
          type="button"
          onClick={filters.reset}
          className="hit ml-1 shrink-0 px-2 text-sm font-semibold text-ink-mid underline-offset-4 hover:text-navy hover:underline"
        >
          Tout effacer
        </button>
      )}
    </div>
  )
}
