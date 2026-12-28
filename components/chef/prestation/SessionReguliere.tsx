'use client'

import { useState } from 'react'
import { CalendarClock, Repeat } from 'lucide-react'
import { ChoisirDate } from '@/components/client/series/ChoisirDate'
import { refusSerie } from '@/components/client/series/ChangerLaDate'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { track } from '@/lib/analytics'
import type { Booking } from '@/lib/api/bookings'
import { useAutreDate, useNePlusGarder, useSerieDuClient } from '@/lib/api/series'
import { jourDuRythme, jourLong, jourSeul, nomDuJour } from '@/lib/client/series'
import { cn } from '@/lib/utils'

/* Les sessions régulières côté batch cooker (maquettes validées par MajorD le 27/12). */

/** « Chaque mercredi », sur une prestation d'un client régulier. */
export function RepereRegulier({ booking: b, className }: { booking: Booking; className?: string }) {
  if (!b.series) return null
  const rythme = jourDuRythme(b.series.everyWeeks, b.series.weekday)
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-semibold text-navy', className)}>
      <Repeat className="h-4 w-4 shrink-0" aria-hidden />
      {rythme}
      {/* Au-dessus du bouton qui couvre toute la ligne. */}
      <InfoPopover label={`Que veut dire « ${rythme} » ?`} className="relative z-[1]">
        Ce client revient au même créneau ; vous acceptez chaque session séparément.
      </InfoPopover>
    </span>
  )
}

/** Au-dessus de la réponse : ce qu'elle engage, et la session d'après. */
export function RappelRegulier({ booking: b }: { booking: Booking }) {
  const serie = useSerieDuClient(b.series?.id).data
  if (!b.series) return null
  const prenom = (b.client?.name ?? 'le client').split(' ')[0]
  const suivante = serie?.dates.find(
    (d) => ['held', 'to_confirm'].includes(d.state) && d.startsAt > b.startsAt,
  )
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-semibold text-navy">
        <Repeat className="h-4 w-4 shrink-0" aria-hidden />
        Session régulière, {jourDuRythme(b.series.everyWeeks, b.series.weekday).toLowerCase()}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
        Votre réponse ne vaut que pour cette session.
        {suivante &&
          ` La suivante, le ${jourSeul(suivante.startsAt)}, vous sera demandée une fois confirmée par ${prenom}.`}
      </p>
    </>
  )
}

/** Un autre créneau à la place de celui demandé : le client le confirme, rien n'est prélevé. */
export function ProposerAutreDate({ booking: b, disabled }: { booking: Booking; disabled?: boolean }) {
  const serie = useSerieDuClient(b.series?.id).data
  const autre = useAutreDate()
  const toast = useToast()
  const [ouvert, setOuvert] = useState(false)
  if (!b.series) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        disabled={disabled || !serie}
        className="btn btn-outline"
      >
        <CalendarClock className="h-4 w-4" aria-hidden />
        Proposer une autre date
      </button>
      {ouvert && serie && (
        <ChoisirDate
          prevue={b.startsAt}
          chef={serie.chef}
          offerId={serie.serviceOffer.id}
          enCours={autre.isPending}
          erreur={autre.error ? refusSerie(autre.error, 'La date n’a pas pu être proposée.') : null}
          onChoisir={(startsAt) =>
            autre.mutate(
              { id: b.id, startsAt },
              {
                onSuccess: () => {
                  track('serie_autre_date')
                  setOuvert(false)
                  toast.success(
                    'Nouvelle date proposée',
                    `Le créneau du ${jourLong(startsAt)} est gardé. Le client le confirme, puis vous acceptez.`,
                  )
                },
              },
            )
          }
          onClose={() => {
            autre.reset()
            setOuvert(false)
          }}
        />
      )}
    </>
  )
}

/** Un empêchement plus long : ne plus garder le créneau de ce client. */
export function NePlusGarder({ booking: b }: { booking: Booking }) {
  const serie = useSerieDuClient(b.series?.id).data
  const arreter = useNePlusGarder()
  const toast = useToast()
  const [ouvert, setOuvert] = useState(false)
  if (!serie || serie.endedAt) return null
  const prenom = (b.client?.name ?? 'le client').split(' ')[0]
  return (
    <Card>
      <p className="font-display text-lg font-bold text-navy">Un empêchement plus long ?</p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
        Vous pouvez ne plus garder ce créneau. Les sessions déjà acceptées restent prévues, et un e-mail
        prévient {prenom}.
      </p>
      <button type="button" onClick={() => setOuvert(true)} className="btn btn-outline mt-3">
        Ne plus garder ce créneau
      </button>
      <ConfirmDialog
        open={ouvert}
        onClose={() => {
          arreter.reset()
          setOuvert(false)
        }}
        onConfirm={() =>
          arreter.mutate(serie.id, {
            onSuccess: () => {
              track('serie_arretee_chef')
              setOuvert(false)
              toast.success('Le créneau n’est plus gardé', 'Le client est prévenu.')
            },
          })
        }
        tone="danger"
        title={`Ne plus garder le créneau du ${nomDuJour(serie.weekday)} ?`}
        points={[
          'Les dates que le client n’a pas confirmées sont libérées tout de suite.',
          'Les sessions déjà acceptées restent prévues.',
          'Le client est prévenu par e-mail. Pour recommencer, c’est à lui de réserver.',
        ]}
        confirmLabel="Ne plus garder ce créneau"
        cancelLabel="Garder le créneau"
        pending={arreter.isPending}
        error={arreter.error ? refusSerie(arreter.error, 'Le changement n’a pas été enregistré.') : null}
      />
    </Card>
  )
}
