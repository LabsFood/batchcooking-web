'use client'

import Link from 'next/link'
import { AlertTriangle, Check, Loader2, Save } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { focusField } from '@/lib/chef/readiness'
import RecipeHistory from '../RecipeHistory'
import { isConflict } from './erreurs-api'
import { MissingGroup } from './Champs'
import { VersionCard } from './VersionCard'
import type { Fiche } from './types'

/** « Prête ? », la version, l’historique et les actions. */
export function PanneauPrete({ f }: { f: Fiche }) {
  const {
    dish, readiness, sentRows, stepRows, dirty, lockVersion, conflict, saving, autosaving,
    reloading, restoring, replaceWith, setRestoring, setConflictSeen, error, saveError, blocked,
    problems, saveable, backHref, confirmLeave,
  } = f
  return (
    <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
      <section className="card-shell rounded-2xl p-5 lg:p-6">
        <h3 className="flex items-center gap-1 font-display text-base font-bold text-navy">
          Prête ?
          <InfoPopover label="Que veut dire « Prête » ?">
            Une fiche est Prête quand tout ce qui sert à cuisiner et à faire les
            courses est rempli, et ses allergènes confirmés. L’origine et le
            matériel ne sont jamais demandés. Publier demande en plus une
            description courte.
          </InfoPopover>
        </h3>

        {!dish ? (
          <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
            Enregistrez le plat : la liste de ce qui manque s’affiche ensuite.
          </p>
        ) : (
          <>
            {readiness?.ready && (
              <p className="mt-2 flex items-start gap-2 text-[13px] leading-relaxed text-mint-ink">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {readiness.toPublish.length === 0
                  ? 'La fiche est Prête et publiable. Vous publierez depuis la liste de vos plats, quand il vous conviendra.'
                  : 'La fiche est Prête. Pour la publier, il reste les points ci-dessous.'}
              </p>
            )}
            <MissingGroup
              title="Pour être Prête, il manque"
              items={readiness?.problems ?? []}
              rows={sentRows}
              stepRows={stepRows}
            />
            <MissingGroup
              title="Pour publier, il manque"
              items={readiness?.toPublish ?? []}
              rows={sentRows}
              stepRows={stepRows}
            />
            <MissingGroup
              title="À surveiller"
              note="Ces points n’empêchent rien."
              items={readiness?.warnings ?? []}
              rows={sentRows}
              stepRows={stepRows}
              alert
            />
          </>
        )}
        {dish && dirty && (
          <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
            Calculé sur la fiche enregistrée : vos dernières modifications compteront
            une fois enregistrées.
          </p>
        )}
      </section>

      {dish && <VersionCard dish={dish} />}
      {dish && (
        <RecipeHistory
          dish={dish}
          lockVersion={lockVersion}
          dirty={dirty}
          disabled={conflict || saving || autosaving || reloading || restoring}
          onRestored={(restored) => replaceWith(restored, restored)}
          onPending={setRestoring}
          onConflict={() => setConflictSeen(true)}
        />
      )}

      {error && !isConflict(saveError) && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      {/* Ce que l'API refuserait : chaque point mène à son champ. */}
      {blocked && (
        <div className="rounded-2xl bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-700">
          <p className="font-semibold">À corriger avant d’enregistrer</p>
          <ul className="mt-1.5 space-y-1">
            {Object.entries(problems).map(([id, text]) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => focusField(id)}
                  className="text-left underline decoration-red-300 underline-offset-2 hover:decoration-red-700"
                >
                  {text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Les actions, à côté du formulaire sur grand écran. */}
      <div className="hidden flex-col gap-2 lg:flex">
        <button
          type="submit"
          disabled={!saveable || saving || autosaving || conflict || Boolean(blocked)}
          className="btn btn-primary w-full text-xs disabled:cursor-not-allowed disabled:opacity-55"
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Enregistrement…
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" aria-hidden />
              {dish ? 'Enregistrer les modifications' : 'Créer le plat'}
            </>
          )}
        </button>
        <Link href={backHref} onClick={confirmLeave} className="btn btn-outline w-full text-xs">
          Annuler
        </Link>
        {!saveable && (
          <p className="text-xs leading-relaxed text-ink-soft">
            Le nom et le temps de préparation sont nécessaires pour
            enregistrer.
          </p>
        )}
      </div>
    </aside>
  )
}
