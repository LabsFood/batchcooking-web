'use client'

import type { ReactNode } from 'react'
import { AlertTriangle, Check, Clock, Loader2, MessageSquareQuote } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import type { FridgeDish } from '@/lib/api/household'
import { useReheatModes } from '@/lib/api/referentials'
import { jourCourt, joursAvant } from '@/lib/client/jours'
import { REHEAT_MODES, reheatingLine, storageLine } from '@/lib/recipe-fields'
import { cn } from '@/lib/utils'

/** « À manger avant demain » : proche ou passé en rouge, le reste en ambre. */
function DateLimite({ dish, session }: { dish: FridgeDish; session: string }) {
  const { date, fridgeDays } = dish.eatBefore
  if (!date) {
    return (
      <p className="text-[13px] leading-relaxed text-ink-mid">
        La recette ne donne pas de durée au réfrigérateur : demandez-la à votre batch cooker.
      </p>
    )
  }
  const dans = joursAvant(date)
  const texte =
    dans < 0
      ? `Date dépassée : ${jourCourt(date)}`
      : dans === 0
        ? 'À manger aujourd’hui'
        : dans === 1
          ? 'À manger avant demain'
          : `À manger avant ${jourCourt(date)}`
  return (
    <p className="flex items-center gap-1.5">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold leading-tight',
          dish.urgency === 'ok' ? 'bg-amber-soft text-amber-ink' : 'bg-red-100 text-red-700',
        )}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {texte}
      </span>
      <InfoPopover label="Comment cette date est calculée" className="h-8 w-8">
        Le jour de la session ({jourCourt(session)}) plus {fridgeDays} jour
        {(fridgeDays ?? 0) > 1 ? 's' : ''} au réfrigérateur, d’après la recette.
      </InfoPopover>
    </p>
  )
}

function Ligne({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <p>
      <span className="font-semibold text-navy">{titre} — </span>
      {children}
    </p>
  )
}

export function PlatDuFrigo({
  dish,
  session,
  enCours,
  occupe,
  onMange,
}: {
  dish: FridgeDish
  /** Le jour de la session, pour dire d'où vient la date. */
  session: string
  enCours: boolean
  occupe: boolean
  onMange: () => void
}) {
  const modes = useReheatModes(REHEAT_MODES)
  const rechauffage = reheatingLine(dish.reheating ?? undefined, modes)
  const conservation = storageLine(
    dish.storage?.method
      ? {
          method: dish.storage.method,
          days: dish.storage.days ?? 0,
          container: dish.storage.container ?? null,
        }
      : undefined,
  )
  const congelation =
    dish.storage?.freezable === true
      ? [
          dish.storage.freezerMonths ? `jusqu’à ${dish.storage.freezerMonths} mois` : 'possible',
          dish.storage.thawing,
        ]
          .filter(Boolean)
          .join(' · ')
      : null
  const { notes } = dish

  return (
    <li className="panel flex flex-col gap-3 p-4 sm:p-5">
      <h3 className="font-display text-[17px] font-bold leading-snug text-navy">{dish.name}</h3>
      <DateLimite dish={dish} session={session} />
      {dish.eatBefore.fridgeAlert && (
        <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-amber-ink">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Plusieurs jours au réfrigérateur : vérifiez l’aspect et l’odeur avant de manger.
        </p>
      )}
      <div className="space-y-0.5 text-sm leading-relaxed text-ink-mid">
        <Ligne titre="Réchauffage">{rechauffage ?? 'non précisé par la recette.'}</Ligne>
        {dish.reheating?.note && <p>{dish.reheating.note}</p>}
        <Ligne titre="Conservation">{conservation ?? 'non précisée par la recette.'}</Ligne>
        {congelation && <Ligne titre="Congélation">{congelation}</Ligne>}
      </div>
      {(notes.reheating || notes.storage) && (
        <div className="rounded-xl bg-amber-soft/50 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-mid">
          <p className="mb-0.5 flex items-center gap-1.5 font-semibold text-navy">
            <MessageSquareQuote className="h-3.5 w-3.5 text-amber-ink" aria-hidden />
            Le mot de votre batch cooker
          </p>
          {notes.reheating && <p>{notes.reheating}</p>}
          {notes.storage && <p>{notes.storage}</p>}
        </div>
      )}
      <button
        type="button"
        className="btn btn-outline mt-auto self-start"
        disabled={occupe}
        onClick={onMange}
      >
        {enCours ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Check className="h-4 w-4" aria-hidden />
        )}
        Marquer comme mangé
        <span className="sr-only"> : {dish.name}</span>
      </button>
    </li>
  )
}
