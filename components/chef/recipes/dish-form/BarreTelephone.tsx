'use client'

import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import type { Fiche } from './types'

/** Sur un téléphone, la barre des actions qui suit la page. */
export function BarreTelephone({ f }: { f: Fiche }) {
  const {
    barAlert, barWarning, readiness, dish, backHref, confirmLeave, saveable, saving, autosaving,
    conflict, blocked,
  } = f
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(31,42,55,0.08)] bg-paper/95 backdrop-blur lg:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p
          role="status"
          className={`min-w-0 flex-1 text-[13px] ${barAlert ? 'font-semibold text-red-700' : 'text-ink-mid'}`}
        >
          {barWarning ??
            ((readiness?.problems.length ?? 0) > 0
                ? `Il manque ${readiness!.problems.length} point${readiness!.problems.length > 1 ? 's' : ''} pour que la fiche soit Prête.`
                : (readiness?.toPublish.length ?? 0) > 0
                  ? `La fiche est Prête ; il manque ${readiness!.toPublish.length} point${readiness!.toPublish.length > 1 ? 's' : ''} pour publier.`
                  : dish
                    ? 'La fiche est Prête : rien n’est public tant que vous ne publiez pas.'
                    : 'Enregistré en brouillon : rien n’est public tant que vous ne publiez pas.')}
        </p>
        <div className="flex gap-2">
          <Link href={backHref} onClick={confirmLeave} className="btn btn-outline text-xs">
            Annuler
          </Link>
          <button
            type="submit"
            disabled={!saveable || saving || autosaving || conflict || Boolean(blocked)}
            className="btn btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-55"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> …
              </>
            ) : (
              'Enregistrer'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
