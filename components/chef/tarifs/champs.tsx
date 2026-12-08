'use client'

import type { ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'

/* Les petits champs du panneau « Modifier l'offre ». Chacun garde sa valeur
   telle que l'API la veut : des centimes pour un prix, `null` pour « pas dit ». */

/** Une partie du formulaire : un titre, une précision, puis les champs. */
export function Partie({
  titre,
  precision,
  children,
}: {
  titre: string
  precision?: string
  children: ReactNode
}) {
  return (
    <section className="px-5 py-5 sm:px-7 [&+&]:border-t [&+&]:border-[rgba(31,42,55,0.07)]">
      <h3 className="mb-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="font-display text-[17px] font-bold leading-tight text-navy">{titre}</span>
        {precision && <span className="text-xs text-ink-soft">{precision}</span>}
      </h3>
      {children}
    </section>
  )
}

export function Libelle({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
      {children}
    </label>
  )
}

export function Aide({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{children}</p>
}

/**
 * Un nombre entier qu'on règle au clic, sans viser un petit champ. Vide (`null`)
 * tant que rien n'est dit : le premier « + » part de `depart`.
 */
export function Compteur({
  id,
  label,
  value,
  min,
  max,
  depart,
  onChange,
}: {
  id: string
  label: string
  value: number | null | undefined
  min: number
  max: number
  depart: number
  onChange: (n: number) => void
}) {
  const n = value ?? null
  const bouton =
    'flex h-10 w-10 items-center justify-center text-navy transition-colors hover:bg-cream-soft disabled:opacity-35 disabled:hover:bg-transparent'
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="inline-flex items-stretch overflow-hidden rounded-xl border-[1.5px] border-[rgba(31,42,55,0.14)] bg-paper"
    >
      <button
        type="button"
        aria-label={`${label} : un de moins`}
        disabled={n == null || n <= min}
        onClick={() => onChange(Math.max(min, (n ?? depart) - 1))}
        className={bouton}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <output
        aria-live="polite"
        className="flex min-w-12 items-center justify-center border-x-[1.5px] border-[rgba(31,42,55,0.1)] px-2 text-[15px] font-semibold tabular-nums text-ink"
      >
        {n ?? '—'}
      </output>
      <button
        type="button"
        aria-label={`${label} : un de plus`}
        disabled={n != null && n >= max}
        onClick={() => onChange(n == null ? depart : Math.min(max, n + 1))}
        className={bouton}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

/** Un prix en euros, gardé en centimes. Vide : pas encore dit (0 est un prix). */
export function ChampEuros({
  id,
  cents,
  placeholder,
  onChange,
  className = '',
}: {
  id: string
  cents: number | null | undefined
  placeholder?: string
  onChange: (cents: number | null) => void
  className?: string
}) {
  return (
    <span className={`relative block ${className}`}>
      <input
        id={id}
        type="number"
        min={0}
        step="0.01"
        inputMode="decimal"
        value={cents == null || Number.isNaN(cents) ? '' : (cents / 100).toString()}
        onChange={(e) =>
          onChange(e.target.value === '' ? null : Math.round(Number(e.target.value) * 100))
        }
        placeholder={placeholder}
        className="input-base py-2.5 pr-9 font-semibold tabular-nums"
      />
      <span aria-hidden className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-soft">
        €
      </span>
    </span>
  )
}

/** Un interrupteur : une pilule qui dit « oui » ou « non », pas une case. */
export function Interrupteur({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean
  onChange: (on: boolean) => void
  /** Ce que l'interrupteur règle, pour les lecteurs d'écran. */
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      // La zone cliquable déborde du dessin (Fitts), le dessin reste discret.
      className={`hit relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
        on ? 'bg-mint-ink' : 'bg-[#C9D3DC]'
      }`}
    >
      <span
        aria-hidden
        // déplacement : glisse en 150 ms, courbe d'interface
        className={`h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-150 ${
          on ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}
