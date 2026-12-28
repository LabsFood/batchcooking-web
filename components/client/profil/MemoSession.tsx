'use client'

import { useState } from 'react'
import { AlertTriangle, Loader2, NotebookPen, Plus, RotateCw, X } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import { useMemoAction, useMemos, type Memo } from '@/lib/api/household'
import { apiMessage } from '@/lib/api/messages'
import { jourCourt, jourDeParis, jourMois } from '@/lib/client/jours'
import { cn } from '@/lib/utils'
import { Card } from './briques'

const REESSAYER = 'Réessayez dans un instant.'

/** « À prévoir pour la prochaine session » : noté au fil de la semaine, gardé aussitôt. */
export function MemoSession() {
  const memos = useMemos()
  return (
    <Card title="À prévoir pour la prochaine session" Icon={NotebookPen}>
      <p className="-mt-1 mb-2 text-[13px] leading-relaxed text-ink-soft">
        Notez au fil de la semaine. Repris dans votre prochain menu et transmis à votre batch{' '}
        <span className="whitespace-nowrap">
          cooker.{' '}
          <InfoPopover label="Ce que deviennent vos notes">
            Une note se coche toute seule quand elle part avec une réservation. Décochez-la pour la
            transmettre encore une fois.
          </InfoPopover>
        </span>
      </p>
      {memos.isPending ? (
        <SkeletonGroup className="space-y-3 py-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </SkeletonGroup>
      ) : memos.isLoadingError ? (
        <div className="flex flex-wrap items-center gap-3 py-2 text-sm text-ink-mid">
          Vos notes n’arrivent pas.
          <button type="button" className="btn btn-outline" onClick={() => memos.refetch()}>
            <RotateCw className="h-4 w-4" aria-hidden />
            Réessayer
          </button>
        </div>
      ) : (
        <Notes memos={memos.data.memos} />
      )}
    </Card>
  )
}

function Notes({ memos }: { memos: Memo[] }) {
  const { visibles, ...pages } = useParCinq(memos)
  const [texte, setTexte] = useState('')
  const [allergie, setAllergie] = useState(false)
  const action = useMemoAction()
  const toast = useToast()
  const occupe = action.isPending
  const ajout = occupe && !!action.variables && 'add' in action.variables

  const refus = (titre: string) => (e: unknown) => toast.error(titre, apiMessage(e, REESSAYER))

  function ajouter() {
    const note = texte.trim()
    if (note.length < 2 || occupe) return
    action.mutate(
      { add: note },
      {
        onSuccess: ({ allergyToDeclare }) => {
          setTexte('')
          setAllergie(!!allergyToDeclare)
          pages.setPage(0)
        },
        onError: refus('La note n’est pas gardée'),
      },
    )
  }

  return (
    <>
      <ul className="divide-y divide-[var(--line)]">
        {visibles.map((memo) => (
          <li key={memo.id} className="flex items-start gap-1 py-2.5">
            <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="case-plat mt-0.5"
                checked={memo.taken}
                disabled={occupe}
                onChange={(e) =>
                  action.mutate(
                    { tick: memo.id, taken: e.target.checked },
                    { onError: refus('La note n’a pas changé') },
                  )
                }
              />
              <span className="min-w-0">
                <span
                  className={cn(
                    'block break-words text-[15px] leading-snug',
                    memo.taken ? 'text-ink-soft' : 'text-ink',
                  )}
                >
                  {memo.text}
                </span>
                <span className="mt-0.5 block text-[13px] text-ink-soft">
                  Vous · {jourCourt(jourDeParis(memo.createdAt))}
                  {memo.booking &&
                    ` · transmis pour le ${jourMois(jourDeParis(memo.booking.startsAt))}`}
                </span>
              </span>
            </label>
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-cream-soft hover:text-navy disabled:opacity-50"
              aria-label={`Supprimer la note : ${memo.text}`}
              disabled={occupe}
              onClick={() =>
                action.mutate(
                  { remove: memo.id },
                  { onError: refus('La note n’est pas supprimée') },
                )
              }
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Pages {...pages} label="notes" />

      {allergie && (
        <p
          role="alert"
          className="mt-2 flex items-start gap-2 rounded-xl border border-red-700 bg-red-50 px-3.5 py-3 text-[13px] leading-relaxed text-red-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-semibold">
              Cette note parle d’une allergie qui n’est pas dans votre profil.
            </strong>{' '}
            Une note ne protège pas : aucun plat n’est vérifié avec elle.{' '}
            <a href="#allergies" className="font-semibold underline underline-offset-2">
              Déclarer cette allergie
            </a>
          </span>
        </p>
      )}

      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ajouter()
        }}
      >
        <input
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          maxLength={200}
          placeholder="Ajouter une note…"
          aria-label="Ajouter une note"
          className="input-base min-w-0 flex-1 text-sm"
        />
        <button
          type="submit"
          aria-label="Garder cette note"
          disabled={occupe || texte.trim().length < 2}
          className="btn btn-outline shrink-0 !px-3.5"
        >
          {ajout ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
        </button>
      </form>
    </>
  )
}
