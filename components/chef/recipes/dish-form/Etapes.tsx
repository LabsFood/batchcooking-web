'use client'

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useStepTypes } from '@/lib/api/referentials'
import { DISH_LIMITS, newStepRow, type StepRow } from '@/lib/recipe-fields'
import { invalidProps, ProblemText, RequiredMark } from './Champs'

export function StepRows({
  value,
  problems,
  onEdit,
}: {
  value: StepRow[]
  /** Les messages par id de champ (`step-2-minutes`…), ceux du formulaire puis ceux de l'API. */
  problems: Record<string, string>
  /** Applique une modification à la liste du moment. */
  onEdit: (fn: (steps: StepRow[]) => StepRow[]) => void
}) {
  const types = useStepTypes()
  /* Par la clé de l'étape : l'étape en cours de frappe reste la sienne. */
  const set = (key: string, patch: Partial<StepRow>) =>
    onEdit((steps) => steps.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  const move = (i: number, by: -1 | 1) => {
    const j = i + by
    onEdit((steps) => {
      const next = [...steps]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
    /* Les étapes ont une clé : React déplace la ligne dans la page, et le bouton
       pressé perd le focus en route. On le lui rend, sur l'étape déplacée (l'autre
       flèche si celle-ci est désormais désactivée). */
    requestAnimationFrame(() => {
      const dir = by < 0 ? 'up' : 'down'
      const same = document.getElementById(`step-${j}-${dir}`) as HTMLButtonElement | null
      const other = document.getElementById(`step-${j}-${by < 0 ? 'down' : 'up'}`)
      ;(same && !same.disabled ? same : other)?.focus()
    })
  }

  return (
    <div id="steps" className="mt-5">
      <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
        Étapes <RequiredMark />
        <InfoPopover label="Pourquoi un type par étape ?">
          Le type (préparation, cuisson, refroidissement, mise en boîte) range la
          session et la fiche. Une étape sans type empêche la fiche d’être Prête. La
          durée est facultative. Les flèches changent l’ordre.
        </InfoPopover>
      </p>
      {value.length === 0 ? (
        <p className="mb-2 text-[13px] text-ink-soft">
          Aucune étape écrite pour l’instant.
        </p>
      ) : (
        <ol className="mb-2 space-y-3">
          {value.map((step, i) => (
            <li key={step.key} className="flex items-start gap-2">
              <span
                aria-hidden
                className="mt-2.5 w-5 shrink-0 text-right text-xs tabular-nums text-ink-soft"
              >
                {i + 1}.
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <textarea
                  id={`step-${i}-text`}
                  value={step.text}
                  rows={2}
                  maxLength={DISH_LIMITS.stepText}
                  onChange={(e) => set(step.key, { text: e.target.value })}
                  aria-label={`Étape ${i + 1}`}
                  {...invalidProps(problems, `step-${i}-text`)}
                  className="input-base w-full resize-y"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    id={`step-${i}-type`}
                    value={step.type}
                    onChange={(e) => set(step.key, { type: e.target.value })}
                    aria-label={`Type de l’étape ${i + 1}`}
                    {...invalidProps(problems, `step-${i}-type`, step.text.trim() !== '' && !step.type)}
                    className="input-base w-44 py-1.5 text-[13px]"
                  >
                    <option value="">Type à choisir</option>
                    {types.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    id={`step-${i}-minutes`}
                    type="number"
                    min={0}
                    max={DISH_LIMITS.minutes}
                    step={1}
                    value={step.minutes}
                    onChange={(e) => set(step.key, { minutes: e.target.value })}
                    placeholder="Durée"
                    aria-label={`Durée de l’étape ${i + 1}, en minutes`}
                    {...invalidProps(problems, `step-${i}-minutes`)}
                    className="input-base w-24 py-1.5 text-[13px]"
                  />
                  <span className="text-xs text-ink-soft">min</span>
                </div>
                {Object.entries(problems)
                  .filter(([id]) => id.startsWith(`step-${i}-`))
                  .map(([id, text]) => (
                    <p key={id} id={`${id}-problem`} role="alert" className="text-xs font-semibold text-red-700">
                      {text}
                    </p>
                  ))}
              </div>
              <div className="mt-1 flex shrink-0 flex-col">
                <button
                  id={`step-${i}-up`}
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={`Monter l’étape ${i + 1}`}
                  className="flex h-7 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-cream-soft hover:text-navy disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  id={`step-${i}-down`}
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === value.length - 1}
                  aria-label={`Descendre l’étape ${i + 1}`}
                  className="flex h-7 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-cream-soft hover:text-navy disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit((steps) => steps.filter((s) => s.key !== step.key))}
                  aria-label={`Retirer l’étape ${i + 1}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <ProblemText id="steps" msgs={problems} />
      <button
        type="button"
        onClick={() => onEdit((steps) => [...steps, newStepRow()])}
        className="btn btn-outline text-xs"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter une étape
      </button>
    </div>
  )
}
