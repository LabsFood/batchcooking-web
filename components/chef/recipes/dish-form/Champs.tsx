'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AlertTriangle, ChevronRight, Info, X } from 'lucide-react'
import { REVEAL_SECTION, fieldTarget, focusField, problemText } from '@/lib/chef/readiness'
import type { Problem } from '@/lib/api/chef-catalog'

// ── Ce qu'il manque ─────────────────────────────────────────────────────────

/**
 * Un groupe du panneau « Prête ? » : chaque point renvoie à son champ (défilement
 * et focus). `rows` ramène le rang d'une ligne de l'API à la ligne affichée.
 */
export function MissingGroup({
  title,
  note,
  items,
  rows,
  stepRows,
  alert = false,
}: {
  title: string
  note?: string
  items: Problem[]
  rows: number[]
  stepRows: number[]
  alert?: boolean
}) {
  if (items.length === 0) return null
  return (
    <div className="mt-3">
      <p className="text-[13px] font-semibold text-navy">
        {title}
        {note && <span className="ml-1.5 font-normal text-ink-soft">{note}</span>}
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((m) => {
          const target = fieldTarget(m.field, { rows, stepRows, code: m.code })
          return (
            <li
              key={`${m.code}-${m.field}`}
              className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-mid"
            >
              <span
                aria-hidden
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${alert ? 'bg-ink-soft' : 'bg-amber'}`}
              />
              {target ? (
                <button
                  type="button"
                  onClick={() => focusField(target)}
                  className="text-left underline decoration-ink-soft/40 underline-offset-2 hover:text-navy hover:decoration-navy"
                >
                  {problemText(m)}
                </button>
              ) : (
                problemText(m)
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ── Petits blocs ────────────────────────────────────────────────────────────

/** `aria-invalid` et `aria-describedby` d'un champ, d'après son message (`also` : une autre raison de le marquer). */
export function invalidProps(msgs: Record<string, string>, id: string, also = false) {
  return {
    'aria-invalid': also || Boolean(msgs[id]) || undefined,
    'aria-describedby': msgs[id] ? `${id}-problem` : undefined,
  }
}

/** Le message d'un champ refusé, sous le champ : son `aria-describedby` y renvoie. */
export function ProblemText({ id, msgs }: { id: string; msgs: Record<string, string> }) {
  if (!msgs[id]) return null
  return (
    <span id={`${id}-problem`} role="alert" className="mt-1 block text-xs font-semibold text-red-700">
      {msgs[id]}
    </span>
  )
}

/** Une alerte de carte, lue quand la carte est repliée. */
export type GroupNote = { tone: 'danger' | 'warning' | 'info'; text: string; target?: string | null }

/** Repliée, une carte montre au plus ce nombre d'alertes, puis « et N autres ». */
const MAX_GROUP_NOTES = 3

const NOTE_TONE: Record<GroupNote['tone'], string> = {
  danger: 'text-red-700',
  warning: 'text-[#8B6200]',
  info: 'text-ink-mid',
}

/**
 * Une carte du formulaire, en accordéon : un clic sur le titre l'ouvre ou la
 * replie. Repliée, elle dit ce qu'elle contient (`summary`) et liste ses
 * alertes (`notes`), chacune menant à son champ. Le contenu reste monté
 * (`hidden`) : les ids, l'état et la validation ne dépendent pas de l'ouverture.
 * Un focus vers un champ replié (`focusField`) ou un champ invalide ouvre la carte.
 * Mouvement : le chevron tourne en 150 ms, coupé en reduced-motion.
 */
export function Group({
  title,
  hint,
  summary,
  notes = [],
  defaultOpen = false,
  children,
}: {
  title: string
  hint?: string
  summary?: string
  notes?: GroupNote[]
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = body.current
    if (!el) return
    // Synchrone : `focusField` donne le focus juste après.
    const reveal = () => flushSync(() => setOpen(true))
    el.addEventListener(REVEAL_SECTION, reveal)
    // Capture : `invalid` ne remonte pas, et le navigateur montre le champ juste après.
    el.addEventListener('invalid', reveal, true)
    return () => {
      el.removeEventListener(REVEAL_SECTION, reveal)
      el.removeEventListener('invalid', reveal, true)
    }
  }, [])

  const toReview = notes.filter((n) => n.tone !== 'info').length
  const worst = notes.some((n) => n.tone === 'danger') ? 'danger' : toReview > 0 ? 'warning' : null

  return (
    <section className="card-shell rounded-2xl p-5 lg:p-6">
      <h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="group -m-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-xl p-2 text-left"
        >
          <ChevronRight
            aria-hidden
            className={`mt-1 h-4 w-4 shrink-0 text-ink-soft transition-transform duration-150 group-hover:text-navy motion-reduce:transition-none ${
              open ? 'rotate-90' : ''
            }`}
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 font-display text-base font-bold text-navy">
              {title}
              {!open && worst && (
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold ${
                    worst === 'danger' ? 'bg-red-50 text-red-700' : 'bg-amber-soft text-[#8B6200]'
                  }`}
                >
                  {toReview} à revoir
                </span>
              )}
            </span>
            {!open && summary && (
              <span className="mt-1 block text-[13px] leading-relaxed text-ink-mid">{summary}</span>
            )}
          </span>
        </button>
      </h3>

      {!open && notes.length > 0 && (
        <ul className="mt-3 space-y-1 pl-6">
          {notes.slice(0, MAX_GROUP_NOTES).map((n) => (
            <li
              key={n.text}
              className={`flex items-start gap-2 text-xs leading-relaxed ${NOTE_TONE[n.tone]}`}
            >
              {n.tone === 'info' ? (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
              {n.target ? (
                <button
                  type="button"
                  onClick={() => focusField(n.target!)}
                  className="text-left underline decoration-current/30 underline-offset-2 hover:decoration-current"
                >
                  {n.text}
                </button>
              ) : (
                n.text
              )}
            </li>
          ))}
          {notes.length > MAX_GROUP_NOTES && (
            <li className="pl-5.5 text-xs text-ink-soft">
              et {notes.length - MAX_GROUP_NOTES} autre{notes.length - MAX_GROUP_NOTES > 1 ? 's' : ''}
            </li>
          )}
        </ul>
      )}

      <div id={bodyId} ref={body} hidden={!open} data-section-body>
        {hint && (
          <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-ink-soft">{hint}</p>
        )}
        <div className="mt-4 space-y-4">{children}</div>
      </div>
    </section>
  )
}

export function Field({
  label,
  hint,
  required,
  popover,
  className = '',
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  /** Une explication à côté du libellé (`InfoPopover`). */
  popover?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
        {label}
        {required && <RequiredMark />}
        {popover}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs leading-relaxed text-ink-soft">{hint}</span>
      )}
    </label>
  )
}

/** L'astérisque d'un champ demandé pour que la fiche soit Prête (ou pour l'enregistrer). */
export function RequiredMark() {
  return (
    <span className="text-red-600" aria-hidden>
      {' '}*
    </span>
  )
}

/** Un avertissement qui n'empêche rien, mais qu'il faut avoir lu. */
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-amber-soft/60 px-3.5 py-2.5 text-xs leading-relaxed text-[#8B6200]">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      {children}
    </p>
  )
}

export function Chips({
  options,
  selected,
  onToggle,
  tone = 'navy',
}: {
  options: { code: string; label: string }[]
  selected: string[]
  onToggle: (code: string) => void
  tone?: 'navy' | 'danger'
}) {
  if (options.length === 0) {
    return <p className="text-xs text-ink-soft">Référentiel indisponible pour le moment.</p>
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.code)
        return (
          <li key={o.code}>
            <button
              type="button"
              onClick={() => onToggle(o.code)}
              aria-pressed={on}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                on
                  ? tone === 'danger'
                    ? 'bg-red-600 text-white'
                    : 'bg-navy text-white'
                  : 'bg-cream-soft text-ink-mid hover:text-navy'
              }`}
            >
              {o.label}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function FreeList({
  id,
  limits,
  problem,
  value,
  onChange,
  items,
  onAdd,
  onRemove,
  placeholder,
}: {
  /** L'id du champ de saisie : les messages et le panneau « Prête ? » y mènent. */
  id?: string
  /** Les bornes de l'API : combien d'éléments, et combien de caractères chacun. */
  limits?: { items: number; length: number }
  /** Ce que le formulaire ou l'API refuse sur la liste. */
  problem?: string
  value: string
  onChange: (v: string) => void
  items: string[]
  /** Renvoie `false` pour refuser la valeur : le champ garde alors ce qui a été tapé. */
  onAdd: (v: string) => void | boolean
  onRemove: (v: string) => void
  placeholder: string
}) {
  const full = limits !== undefined && items.length >= limits.items
  const add = () => {
    const v = value.trim()
    if (!v || items.includes(v) || full) return
    if (onAdd(v) === false) return
    onChange('')
  }
  return (
    <div>
      <div className="flex gap-2">
        <input
          id={id}
          value={value}
          maxLength={limits?.length}
          disabled={full}
          aria-invalid={problem ? true : undefined}
          aria-describedby={id && (problem || full) ? `${id}-problem` : undefined}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
          className="input-base min-w-0 flex-1 py-2"
        />
        <button type="button" onClick={add} disabled={full} className="btn btn-outline text-xs disabled:opacity-55">
          Ajouter
        </button>
      </div>
      {(problem || full) && (
        <p
          id={id ? `${id}-problem` : undefined}
          role={problem ? 'alert' : undefined}
          className={`mt-1 text-xs ${problem ? 'font-semibold text-red-700' : 'text-ink-soft'}`}
        >
          {problem ?? `${limits!.items} au plus : retirez-en un pour en ajouter un autre.`}
        </p>
      )}
      {items.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {items.map((it) => (
            <li key={it}>
              <button
                type="button"
                onClick={() => onRemove(it)}
                className="inline-flex items-center gap-1.5 rounded-full bg-cream-soft px-3 py-1.5 text-xs text-navy hover:text-red-700"
              >
                {it}
                <X className="h-3 w-3" aria-hidden />
                <span className="sr-only">Retirer</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
