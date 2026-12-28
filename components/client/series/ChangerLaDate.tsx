'use client'

import { useToast } from '@/components/shared/Toaster'
import { ApiError } from '@/lib/api/client'
import { apiMessage } from '@/lib/api/messages'
import { useChangerDate } from '@/lib/api/series'
import { creneau, jourLong } from '@/lib/client/series'
import { reasonText } from '@/lib/reason-codes'
import { ChoisirDate } from './ChoisirDate'

/** Le texte français d'un refus de l'API, avec un repli. */
export const refusSerie = (e: unknown, repli: string) =>
  reasonText(e instanceof ApiError ? (e.body as { code?: string } | null) : null) ?? apiMessage(e, repli)

/** Déplacer une date gardée : le nouveau créneau est gardé aussitôt, à confirmer ensuite. */
export function ChangerLaDate({
  date,
  chef,
  offerId,
  onClose,
}: {
  date: { id: string; startsAt: string }
  chef: { id: string; displayName: string }
  offerId: string
  onClose: () => void
}) {
  const changer = useChangerDate()
  const toast = useToast()
  return (
    <ChoisirDate
      prevue={date.startsAt}
      chef={chef}
      offerId={offerId}
      enCours={changer.isPending}
      erreur={changer.error ? refusSerie(changer.error, 'La date n’a pas pu être changée.') : null}
      onChoisir={(startsAt) =>
        changer.mutate(
          { id: date.id, startsAt },
          {
            onSuccess: (r) => {
              const nouvelle = r.data.flatMap((s) => s.dates).find((d) => d.id === date.id)
              toast.success(
                'Nouvelle date gardée',
                nouvelle
                  ? `${jourLong(nouvelle.startsAt)}, ${creneau(nouvelle.startsAt, nouvelle.endsAt)}.`
                  : undefined,
              )
              onClose()
            },
          },
        )
      }
      onClose={onClose}
    />
  )
}
