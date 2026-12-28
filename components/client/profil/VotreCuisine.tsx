'use client'

import { NotebookPen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from './briques'

/** Les codes de l'API, dans l'ordre de l'écran. */
const EQUIPEMENT = [
  ['oven', 'Four'],
  ['hob', 'Plaques'],
  ['microwave', 'Micro-ondes'],
  ['blender', 'Robot ou mixeur'],
  ['freezer', 'Congélateur'],
  ['containers', 'Boîtes de conservation'],
] as const

/** Ce que la cuisine a déjà : coché d'un geste, le texte libre pour le reste. */
export function VotreCuisine({
  equipment,
  onEquipment,
  notes,
  onNotes,
}: {
  /** `null` : jamais répondu. */
  equipment: string[] | null
  onEquipment: (codes: string[]) => void
  notes: string
  onNotes: (notes: string) => void
}) {
  const coches = equipment ?? []
  return (
    <Card title="Votre cuisine" Icon={NotebookPen}>
      <p className="-mt-1 mb-4 text-[13px] leading-relaxed text-ink-soft">
        Votre batch cooker le voit avant la session et sait quoi apporter.
      </p>
      <fieldset>
        <legend className="sr-only">Ce que votre cuisine a déjà</legend>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {EQUIPEMENT.map(([code, label]) => {
            const coche = coches.includes(code)
            return (
              <label
                key={code}
                className={cn(
                  'flex min-h-14 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-semibold leading-snug text-navy transition-colors',
                  coche ? 'border-navy bg-cream-soft' : 'border-[var(--line-strong)] bg-paper',
                )}
              >
                <input
                  type="checkbox"
                  className="case-plat"
                  checked={coche}
                  onChange={() =>
                    onEquipment(coche ? coches.filter((c) => c !== code) : [...coches, code])
                  }
                />
                {label}
              </label>
            )
          })}
        </div>
      </fieldset>
      <label className="mt-3 block">
        <span className="sr-only">Ce qu’il faut savoir de plus sur votre cuisine</span>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          placeholder="Ex. : plaque à induction 2 feux, peu de plan de travail."
          className="input-base resize-none"
        />
      </label>
    </Card>
  )
}
