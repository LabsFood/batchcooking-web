'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STEPS, type StepId } from './constantes'

/**
 * Où en est la réservation, en une ligne (maquette « Quand et où », MajorD,
 * 06/12). Sur grand écran, trois pastilles reliées à droite du titre ; sur
 * téléphone, trois segments et « Étape 2 sur 3 » au-dessus du titre.
 *
 * Une étape passée se rouvre d'un clic, comme avant. Celles qui viennent ne
 * se sautent pas : chacune a besoin de la précédente.
 */
export function FilEtapes({ step, onGo }: { step: StepId; onGo: (s: StepId) => void }) {
  const index = STEPS.findIndex((s) => s.id === step)

  return (
    <>
      <div className="lg:hidden">
        <ol aria-hidden className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <li
              key={s.id}
              className={cn(
                'h-1 flex-1 rounded-full',
                i < index ? 'bg-mint-ink' : i === index ? 'bg-navy' : 'bg-cream-deep',
              )}
            />
          ))}
        </ol>
        <p className="mt-2 text-xs text-ink-soft">
          Étape {index + 1} sur {STEPS.length} · {STEPS[index].label}
        </p>
      </div>

      <ol aria-label="Étapes de la réservation" className="hidden items-center gap-2.5 lg:flex">
        {STEPS.map((s, i) => {
          const fait = i < index
          const actuel = i === index
          const pastille = (
            <>
              <span
                aria-hidden
                className={cn(
                  'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  fait ? 'bg-mint text-mint-ink' : actuel ? 'bg-navy text-white' : 'bg-cream-deep text-ink-mid',
                )}
              >
                {fait ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
              </span>
              {s.label}
            </>
          )
          return (
            <li key={s.id} className="flex items-center gap-2.5">
              {i > 0 && <span aria-hidden className="h-[1.5px] w-7 bg-[rgba(31,42,55,0.2)]" />}
              {fait ? (
                <button
                  type="button"
                  onClick={() => onGo(s.id)}
                  className="flex min-h-10 items-center gap-2 text-xs font-semibold text-mint-ink hover:text-navy"
                >
                  {pastille}
                  <span className="sr-only"> (fait, revenir à cette étape)</span>
                </button>
              ) : (
                <span
                  aria-current={actuel ? 'step' : undefined}
                  className={cn(
                    'flex min-h-10 items-center gap-2 text-xs font-semibold',
                    actuel ? 'text-navy' : 'text-ink-soft',
                  )}
                >
                  {pastille}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </>
  )
}
