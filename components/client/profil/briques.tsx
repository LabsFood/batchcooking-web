'use client'

import { useState, type ReactNode } from 'react'
import { Plus, X, type LucideIcon } from 'lucide-react'

/* Les briques de « Profil et goûts » : la carte, les étiquettes, le compteur. */

/**
 * Rangée de piments du niveau d'épice. Dessin maison (le jeu d'icônes n'a pas
 * de piment), identique sur tous les systèmes ; couleurs éclaircies sur le
 * fond marine de la case choisie.
 */
export function Peppers({ count, on }: { count: number; on: boolean }) {
  const body = on ? '#F97066' : '#D92D20'
  const cap = on ? '#6CE9A6' : '#2E7D5B'
  return (
    <span className="flex h-[22px] items-end" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 12 24"
          className={`h-[22px] w-[11px] shrink-0 -rotate-12 ${i > 0 ? '-ml-0.5' : ''}`}
        >
          <path d="M6.2 1.2C6 2.6 6.4 3.6 7.6 4.4" fill="none" stroke={cap} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M3.2 6.2C3.6 4.4 8.6 4.2 9 6.2C7.2 7 5 7 3.2 6.2Z" fill={cap} />
          <path
            d="M3.3 6.4C2.6 11 3.2 15.6 4.8 19.2C5.9 21.7 7.6 23.2 9.6 23.2C8.2 20.4 8.8 14.4 8.9 6.4C7 7.3 5.1 7.3 3.3 6.4Z"
            fill={body}
          />
        </svg>
      ))}
    </span>
  )
}

export function Card({
  title,
  Icon,
  children,
  accent,
}: {
  title: string
  Icon: LucideIcon
  children: ReactNode
  accent?: 'red'
}) {
  return (
    <div
      className="card-shell rounded-2xl p-5 lg:p-6"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            accent === 'red' ? 'bg-red-100 text-red-700' : 'bg-amber-soft text-amber-ink'
          }`}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      {children}
    </div>
  )
}

export function Tags({
  items,
  onRemove,
  suggest,
  onAdd,
  tone = 'amber',
}: {
  items: string[]
  onRemove: (v: string) => void
  suggest: string[]
  onAdd: (v: string) => void
  tone?: 'amber' | 'red' | 'mint'
}) {
  const [draft, setDraft] = useState('')
  const toneClass =
    tone === 'red'
      ? 'bg-red-100 text-red-700'
      : tone === 'mint'
        ? 'bg-mint text-mint-ink'
        : 'bg-amber-soft text-amber-ink'

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {items.map((v) => (
          <span key={v} className={`text-xs font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 ${toneClass}`}>
            {v}
            <button onClick={() => onRemove(v)} className="opacity-60 hover:opacity-100">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        {items.length === 0 && (
          <span className="text-xs text-ink-soft">Rien pour l&apos;instant.</span>
        )}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onAdd(draft)
              setDraft('')
            }
          }}
          placeholder="Ajouter…"
          className="input-base text-sm flex-1"
        />
        <button
          type="button"
          onClick={() => {
            onAdd(draft)
            setDraft('')
          }}
          className="px-4 rounded-xl bg-navy text-amber text-xs font-semibold hover:bg-navy-deep transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {suggest.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {suggest
            .filter((s) => !items.includes(s))
            .slice(0, 8)
            .map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onAdd(s)}
                className="text-xs px-2.5 py-1 rounded-full bg-cream-soft text-ink-mid hover:bg-amber-soft hover:text-amber-ink transition-colors"
              >
                + {s}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

export function Counter({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  /** L'API refuse un foyer sans adulte, et plus de vingt : les deux boutons
      s'arrêtent avant le refus plutôt que de le provoquer. */
  min?: number
}) {
  const MAX = 20
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.12em] text-ink-soft mb-2">{label}</p>
      <div className="flex items-center bg-cream-soft rounded-full p-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="hit w-8 h-8 rounded-full bg-paper flex items-center justify-center font-bold"
        >
          –
        </button>
        <span className="flex-1 text-center font-display text-lg font-bold text-navy">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(MAX, value + 1))}
          className="hit w-8 h-8 rounded-full bg-paper flex items-center justify-center font-bold"
        >
          +
        </button>
      </div>
    </div>
  )
}
