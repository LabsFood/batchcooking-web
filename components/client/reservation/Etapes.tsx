'use client'

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Minus, Plus, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Une étape de la réservation : son titre, le fil d'étapes, puis le contenu.
 *
 * `nu` laisse le contenu poser ses propres cartes (l'étape « Quand et où » :
 * une carte de formulaire et le récapitulatif à côté) ; sans lui, l'étape
 * tient dans une seule carte, titre compris.
 */
export function StepCard({
  children,
  title,
  subtitle,
  fil,
  nu = false,
}: {
  children: ReactNode
  title: string
  subtitle?: string
  /** Le fil d'étapes : à droite du titre sur grand écran, au-dessus sur téléphone. */
  fil?: ReactNode
  nu?: boolean
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={cn('col-start-1 row-start-1 min-w-0', !nu && 'card-shell rounded-2xl p-6 lg:p-8')}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold leading-tight text-navy lg:text-[28px]">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-sm text-ink-mid">{subtitle}</p>}
        </div>
        {fil && <div className="order-first shrink-0 lg:order-last">{fil}</div>}
      </div>
      <div className={nu ? 'mt-4 lg:mt-6' : 'mt-6'}>{children}</div>
    </motion.section>
  )
}

/** Un champ : son libellé au-dessus, en clair. `htmlFor` le relie à sa saisie. */
export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) {
  const classe = 'mb-1.5 block text-xs font-semibold text-navy'
  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={classe}>
          {label}
        </label>
      ) : (
        <p className={classe}>{label}</p>
      )}
      {children}
    </div>
  )
}

/**
 * Un compteur sur une ligne : ce qu'on compte et ce que la formule en dit à
 * gauche, moins et plus à droite, en cibles de 40 px.
 */
export function Stepper({
  label,
  Icon,
  value,
  setValue,
  min,
  max,
  hint,
}: {
  label: string
  /** Ce qu'on compte, en image : une pastille de 40 px à gauche. */
  Icon?: LucideIcon
  value: number
  setValue: (n: number) => void
  min: number
  max: number
  /** Ce que la formule comprend : au-delà, c'est un supplément. */
  hint?: ReactNode
}) {
  const bouton =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[rgba(31,42,55,0.16)] bg-paper text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[rgba(31,42,55,0.16)]'
  return (
    <div className="rounded-xl border border-[rgba(31,42,55,0.1)] px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream-soft text-navy"
            >
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-navy">{label}</p>
            {/* Sur téléphone, la règle passe sous le compteur : à côté, elle s'écrasait. */}
            {hint && (
              <p className="mt-0.5 hidden text-xs leading-relaxed text-ink-soft sm:block">{hint}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            aria-label={`${label} : un de moins`}
            onClick={() => setValue(Math.max(min, value - 1))}
            disabled={value <= min}
            className={bouton}
          >
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span
            aria-live="polite"
            className="min-w-[1.5rem] text-center font-display text-[22px] font-bold tabular-nums text-navy"
          >
            {value}
          </span>
          <button
            type="button"
            aria-label={`${label} : un de plus`}
            onClick={() => setValue(Math.min(max, value + 1))}
            disabled={value >= max}
            className={bouton}
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      {hint && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft sm:hidden">{hint}</p>}
    </div>
  )
}

/** Une décision de l'étape : un numéro, un titre, une précision à droite. */
export function Partie({
  numero,
  titre,
  precision,
  icone,
  precisionLarge = false,
  niveau: Titre = 'h3',
  children,
  className,
}: {
  numero: number
  titre: string
  precision?: string
  /** Une icône qui illustre la partie, à droite du titre. */
  icone?: ReactNode
  /** La précision ne tient pas sur un téléphone : elle n'y paraît pas. */
  precisionLarge?: boolean
  /** Le niveau du titre dans la page. */
  niveau?: 'h2' | 'h3'
  children: ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      <Titre className="mb-4 flex items-center gap-3">
        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white"
        >
          {numero}
        </span>
        <span className="font-display text-lg font-bold leading-snug text-navy">{titre}</span>
        {icone && (
          <span
            aria-hidden
            className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#FEF6E9] text-amber-prix"
          >
            {icone}
          </span>
        )}
        {precision && (
          <span
            className={cn(
              'ml-auto whitespace-nowrap text-xs font-medium tabular-nums text-ink-soft',
              precisionLarge && 'hidden sm:inline',
            )}
          >
            {precision}
          </span>
        )}
      </Titre>
      {children}
    </section>
  )
}
