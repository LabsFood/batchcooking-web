'use client'

import Link from 'next/link'
import { ChevronLeft, Loader2, X } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Interrupteur } from '@/components/shared/Interrupteur'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { useTasteAction, type TasteMemory } from '@/lib/api/taste-memory'

/** « Ce qu'Artemis retient » : l'accord, la liste, et « oublier » d'un geste. */
export function MemoireArtemis({ memoire }: { memoire: TasteMemory }) {
  const action = useTasteAction()
  const toast = useToast()
  const { visibles, ...pages } = useParCinq(memoire.notes)
  const occupe = action.isPending
  const oubli = occupe && action.variables && 'forget' in action.variables && action.variables.forget

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/espace-client/profil" className="btn btn-outline self-start">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Profil et goûts
      </Link>

      <section className="panel p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold leading-snug text-navy">
            Utiliser mes avis et mes messages{' '}
            <InfoPopover label="Ce que cet accord permet">
              Sans votre accord, Artemis ne se sert que de vos notes et de « Mon frigo ». Éteignez
              quand vous voulez : ce qui vient de vos avis et de vos messages est alors effacé.
            </InfoPopover>
          </h2>
          <Interrupteur
            on={memoire.enabled}
            label="Utiliser mes avis et mes messages"
            disabled={occupe}
            onChange={(enabled) =>
              action.mutate(
                { enabled, consentVersion: memoire.consent.version },
                {
                  onSuccess: () =>
                    toast.success(
                      enabled
                        ? 'Artemis tiendra compte de vos avis et messages'
                        : 'Artemis a oublié vos avis et vos messages',
                    ),
                  onError: (e) =>
                    toast.error('Votre choix n’est pas gardé', apiMessage(e, 'Réessayez dans un instant.')),
                },
              )
            }
          />
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{memoire.consent.text}</p>
      </section>

      {memoire.notes.length === 0 ? (
        <div className="panel p-6 text-center">
          <p className="font-display text-lg font-bold text-navy">Rien pour l’instant</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-mid">
            Écrivez une note « À prévoir pour la prochaine session » ou marquez vos plats mangés
            dans « Mon frigo » : vos goûts arrivent ici.
          </p>
        </div>
      ) : (
        <section className="panel" aria-label="Vos goûts retenus">
          <ul className="divide-y divide-[var(--line)]">
            {visibles.map((note) => (
              <li key={note.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold leading-snug text-navy">{note.label}</p>
                  <p className="mt-0.5 text-[13px] text-ink-soft">{note.from}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Oublier : ${note.label}`}
                  disabled={occupe}
                  onClick={() =>
                    action.mutate(
                      { forget: note.id },
                      {
                        onSuccess: () => toast.success(`Oublié : ${note.label}`),
                        onError: (e) =>
                          toast.error('Rien n’est oublié', apiMessage(e, 'Réessayez dans un instant.')),
                      },
                    )
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream-soft text-navy transition-colors hover:bg-cream-deep disabled:opacity-50"
                >
                  {oubli === note.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <X className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </li>
            ))}
          </ul>
          {pages.pages > 1 && (
            <div className="border-t border-[var(--line)] px-4 pb-4 pt-3">
              <Pages {...pages} label="goûts retenus" />
            </div>
          )}
        </section>
      )}

      <p className="text-[13px] leading-relaxed text-ink-soft">
        Vos allergies restent dans{' '}
        <Link
          href="/espace-client/profil#allergies"
          className="font-semibold text-navy underline underline-offset-2"
        >
          votre profil
        </Link>
        {'\u00a0: '}Artemis ne peut pas les retirer.
      </p>
    </div>
  )
}
