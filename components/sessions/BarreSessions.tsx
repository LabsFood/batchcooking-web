'use client'

import { useEffect, useRef } from 'react'
import { Select } from '@base-ui/react/select'
import { ArrowUpDown, Check, ChevronDown, Filter, LayoutGrid, List, Search, X } from 'lucide-react'
import { bookingStatusTone } from '@/lib/api/bookings'
import type { Vue } from '@/lib/chef/vue'
import {
  A_FAIRE,
  GROUPES,
  TRIS,
  type Filtres,
  type OptionStatut,
  type Tri,
} from '@/lib/sessions/liste'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   La barre d'une liste de sessions : recherche, Statut, Tri, Cartes / Liste.

   Statut et Tri sont des `Select` de Base UI : clavier, Échap, clic ailleurs et
   lecteur d'écran déjà réglés. Le menu Statut range les étiquettes en À faire /
   En cours / Historique, avec leur nombre ; une étiquette vide reste visible,
   grisée, pour qu'on sache qu'elle existe. La bascule n'a que ses icônes : leur
   nom est dans `aria-label` et `title`.

   La touche « / » place le curseur dans la recherche, hors d'un champ déjà actif.
   ───────────────────────────────────────────────────────────────────────────── */

/** Le point de couleur d'une étiquette : la famille d'état de la prestation. */
const POINT: Record<string, string> = {
  'status-ok': 'bg-mint-ink',
  'status-warn': 'bg-amber',
  'status-bad': 'bg-red-600',
  '': 'bg-ink-soft',
}

const TOUS = '__tous'

const champ =
  'flex h-11 items-center gap-2 rounded-xl border border-[var(--line-strong)] bg-paper px-3 text-sm text-ink-mid transition-colors hover:border-[rgba(31,42,55,0.28)] focus-visible:border-navy focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(44,62,80,0.12)] data-[popup-open]:border-navy'

const popup =
  'max-h-[min(26rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-2xl border border-[var(--line-strong)] bg-paper p-1.5 shadow-[0_18px_40px_-16px_rgba(31,42,55,0.35)] outline-none origin-[var(--transform-origin)] transition-[opacity,transform] duration-150 ease-out data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0'

const item =
  'flex cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-cream-soft data-[disabled]:text-ink-soft/60 data-[selected]:font-semibold data-[selected]:text-navy'

export function BarreSessions({
  filtres,
  changer,
  options,
  total,
  nbAFaire,
  placeholder,
  vue,
  choisirVue,
  ecran,
}: {
  filtres: Filtres
  changer: (patch: Partial<Filtres>) => void
  options: OptionStatut[]
  /** Toutes les sessions sous la recherche : le compte de « Tous les statuts ». */
  total: number
  /** Ce qui attend un geste : l'entrée « Tout ce qui est à faire ». */
  nbAFaire: number
  placeholder: string
  vue: Vue
  choisirVue: (v: Vue) => void
  /** Pour les événements : `sessions` (client) ou `prestations` (batch cooker). */
  ecran: 'sessions' | 'prestations'
}) {
  const recherche = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const cible = e.target as HTMLElement | null
      if (cible?.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      recherche.current?.focus()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])

  // On ne trace que l'usage, jamais le texte tapé.
  const cherche = useRef(false)
  const saisir = (valeur: string) => {
    if (valeur.trim() && !cherche.current) {
      cherche.current = true
      track('liste_recherche', { ecran })
    }
    changer({ recherche: valeur })
  }

  const statutCourant = filtres.statut ?? TOUS
  const libelleStatut =
    filtres.statut === A_FAIRE ? 'À faire' : (filtres.statut ?? 'Tous les statuts')

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative w-full lg:w-auto lg:min-w-0 lg:flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          aria-hidden
        />
        <input
          ref={recherche}
          type="search"
          value={filtres.recherche}
          onChange={(e) => saisir(e.target.value)}
          placeholder={placeholder}
          aria-label="Rechercher"
          aria-keyshortcuts="/"
          maxLength={80}
          className="input-base h-11 w-full pl-9 pr-10 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {filtres.recherche ? (
          <button
            type="button"
            onClick={() => {
              changer({ recherche: '' })
              recherche.current?.focus()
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

      <Select.Root
        value={statutCourant}
        onValueChange={(v) => {
          const statut = v === TOUS || v == null ? null : String(v)
          if (statut) track('liste_filtre_statut', { ecran, groupe: statut === A_FAIRE ? 'faire' : (options.find((o) => o.label === statut)?.groupe ?? 'autre') })
          changer({ statut })
        }}
      >
        <Select.Trigger aria-label="Filtrer par statut" className={cn(champ, 'min-w-0 flex-1 sm:w-52 sm:flex-none')}>
          <Filter className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
          <span className="truncate font-semibold text-navy">
            {statutCourant === TOUS ? (
              <>
                <span className="sm:hidden">Statut</span>
                <span className="hidden sm:inline">Tous les statuts</span>
              </>
            ) : (
              libelleStatut
            )}
          </span>
          <Select.Icon className="ml-auto shrink-0 text-ink-soft">
            <ChevronDown className="h-4 w-4" aria-hidden />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={6} alignItemWithTrigger={false} collisionPadding={8} className="z-[60]">
            <Select.Popup className={cn(popup, 'w-[18rem]')}>
              <Select.Item value={TOUS} className={item}>
                <Coche />
                <Select.ItemText>Tous les statuts</Select.ItemText>
                <Nombre n={total} />
              </Select.Item>
              {GROUPES.map((g) => {
                const dans = options.filter((o) => o.groupe === g.id)
                if (dans.length === 0 && !(g.id === 'faire' && nbAFaire > 0)) return null
                return (
                  <Select.Group key={g.id}>
                    <Select.Separator className="mx-2 my-1 h-px bg-[var(--line)]" />
                    <Select.GroupLabel className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-soft">
                      {g.label}
                    </Select.GroupLabel>
                    {g.id === 'faire' && nbAFaire > 1 && (
                      <Select.Item value={A_FAIRE} className={item}>
                        <Coche />
                        <Select.ItemText>Tout ce qui est à faire</Select.ItemText>
                        <Nombre n={nbAFaire} />
                      </Select.Item>
                    )}
                    {dans.map((o) => (
                      <Select.Item key={o.label} value={o.label} disabled={o.count === 0} className={item}>
                        <Coche />
                        <span
                          aria-hidden
                          className={cn(
                            'h-2 w-2 shrink-0 rounded-full',
                            POINT[bookingStatusTone(o.status)] ?? POINT[''],
                            o.count === 0 && 'opacity-40',
                          )}
                        />
                        <Select.ItemText>{o.label}</Select.ItemText>
                        <Nombre n={o.count} />
                      </Select.Item>
                    ))}
                  </Select.Group>
                )
              })}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>

      <Select.Root value={filtres.tri} onValueChange={(v) => v && changer({ tri: v as Tri })}>
        <Select.Trigger aria-label="Trier" className={cn(champ, 'min-w-0 flex-1 sm:w-56 sm:flex-none')}>
          <ArrowUpDown className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
          <span className="truncate font-semibold text-navy">
            <span className="sm:hidden">{TRIS.find((t) => t.id === filtres.tri)?.court}</span>
            <span className="hidden sm:inline">{TRIS.find((t) => t.id === filtres.tri)?.label}</span>
          </span>
          <Select.Icon className="ml-auto shrink-0 text-ink-soft">
            <ChevronDown className="h-4 w-4" aria-hidden />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={6} alignItemWithTrigger={false} collisionPadding={8} className="z-[60]">
            <Select.Popup className={popup}>
              {TRIS.map((t) => (
                <Select.Item key={t.id} value={t.id} className={item}>
                  <Coche />
                  <Select.ItemText>{t.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>

      <div role="group" aria-label="Affichage" className="hidden shrink-0 sm:inline-flex gap-0.5 rounded-xl bg-[rgba(31,42,55,0.07)] p-1">
        {(
          [
            { id: 'cartes', label: 'Cartes', Icon: LayoutGrid },
            { id: 'liste', label: 'Liste', Icon: List },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={vue === id}
            aria-label={label}
            title={label}
            onClick={() => choisirVue(id)}
            className={cn(
              'flex h-9 w-10 items-center justify-center rounded-lg transition-colors',
              vue === id ? 'bg-paper text-navy shadow-[0_1px_2px_rgba(31,42,55,0.12)]' : 'text-ink-mid hover:text-navy',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  )
}

function Coche() {
  return (
    <span className="flex w-4 shrink-0 justify-center">
      <Select.ItemIndicator>
        <Check className="h-4 w-4 text-navy" aria-hidden />
      </Select.ItemIndicator>
    </span>
  )
}

function Nombre({ n }: { n: number }) {
  return <span className="ml-auto pl-3 text-[13px] tabular-nums text-ink-soft">{n}</span>
}

/** Ce que la liste affiche sous les filtres, et le moyen d'en sortir. Annoncé aux lecteurs d'écran. */
export function ResumeFiltres({
  n,
  mot,
  actif,
  effacer,
}: {
  n: number
  /** `session` ou `prestation` : le pluriel se fait ici. */
  mot: string
  actif: boolean
  effacer: () => void
}) {
  return (
    <p role="status" className="flex min-h-5 flex-wrap items-center gap-3 text-sm tabular-nums text-ink-mid">
      {actif && (
        <>
          <span>
            {n} {mot}
            {n > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={effacer}
            className="font-semibold text-navy underline underline-offset-[3px] hover:text-amber-ink"
          >
            Effacer les filtres
          </button>
        </>
      )}
    </p>
  )
}

/** Le titre d'une section, « À venir » ou « Passées », et ce qu'elle contient. */
export function TitreSection({ titre, detail }: { titre: string; detail: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
      <h2 className="font-display text-xl font-bold text-navy">{titre}</h2>
      <span className="text-[13px] text-ink-soft">{detail}</span>
    </div>
  )
}

/** Le mois d'un groupe de sessions passées. */
export function TitreMois({ mois }: { mois: string }) {
  return (
    <h3 className="pt-1 text-xs font-semibold uppercase tracking-[0.08em] text-ink-soft">{mois}</h3>
  )
}
