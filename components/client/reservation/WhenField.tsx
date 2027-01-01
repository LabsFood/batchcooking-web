'use client'

import { useMemo, useState } from 'react'
import { useChefSlots } from '@/lib/api/bookings'
import DatePicker, { DayLegend } from '@/components/shared/DatePicker'
import { SlotPicker } from '@/components/shared/TimeField'
import { aParis, dayKey, depuisParis } from '@/lib/time'
import { cn } from '@/lib/utils'
import { SLOTS } from './constantes'

/** « 9 h », « 9 h 30 » : l'heure comme on l'écrit en français. */
function heureFr(instant: Date): string {
  const d = aParis(instant)
  const m = d.getMinutes()
  return `${d.getHours()} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`
}

/** « 3 heures », « 2 h 30 », « 45 minutes ». */
function dureeFr(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} minutes`
  if (m === 0) return `${h} heure${h > 1 ? 's' : ''}`
  return `${h} h ${String(m).padStart(2, '0')}`
}

/**
 * Quand : la date, puis le créneau — et seulement ceux qui existent.
 *
 * `GET /chefs/{id}/availability` rend les créneaux réellement réservables chez
 * ce batch cooker (horaires déclarés, moins ses prestations, moins ses blocs).
 * On s'en sert deux fois : pour **éteindre les jours sans créneau** dans le
 * calendrier, et pour lister les heures du jour choisi. Un client ne demande
 * plus un horaire qui sera refusé après coup.
 *
 * Deux replis, parce que l'API a deux façons de ne rien dire :
 *
 * - `scheduled: false` — ce batch cooker n'a posé aucun horaire. Tout reste
 *   possible « sur demande » : on retombe sur les créneaux indicatifs ;
 * - la route échoue (aucune offre de service configurée, par exemple). Même
 *   repli, et on le dit.
 */
/**
 * Un créneau indicatif (« 9h00 – 11h00 ») ramené à un instant.
 *
 * Il ne sert que lorsque le batch cooker n'a publié aucun horaire : l'API
 * accepte alors n'importe quelle heure, et c'est elle qui tranchera.
 */
function isoIndicatif(jour: string, libelleSlot: string): string {
  const m = libelleSlot.match(/(\d{1,2})\s*h\s*(\d{2})?/)
  const h = m ? Number(m[1]) : 9
  const min = m && m[2] ? Number(m[2]) : 0
  const d = new Date(`${jour}T00:00:00`)
  d.setHours(h, min, 0, 0)
  return depuisParis(d).toISOString()
}

export function WhenField({
  chefId,
  chefName,
  offerId,
  date,
  slot,
  onPick,
  moisInitial,
  empile = false,
}: {
  chefId: string | undefined
  chefName: string | null
  /** La durée de cette offre découpe les créneaux rendus par l'API. */
  offerId: string | undefined
  date: string
  slot: string
  onPick: (next: { date: string; slot: string; startsAt: string }) => void
  /** Le mois ouvert au départ ; aujourd'hui sans lui. */
  moisInitial?: Date
  /** Dans un panneau étroit : les heures sous le calendrier. */
  empile?: boolean
}) {
  const [mois, setMois] = useState(() => moisInitial ?? aParis())

  /* La fenêtre lue suit le mois affiché, bornée à 31 jours comme l'API
     l'exige, et jamais avant aujourd'hui. */
  const aujourdhui = aParis()
  aujourdhui.setHours(0, 0, 0, 0)
  const premier = new Date(mois.getFullYear(), mois.getMonth(), 1)
  const debut = premier < aujourdhui ? aujourdhui : premier
  const fin = new Date(debut)
  fin.setDate(debut.getDate() + 31)

  const dispos = useChefSlots(chefId, { from: dayKey(debut), to: dayKey(fin), offerId })

  const parJour = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const iso of dispos.data?.slots ?? []) {
      const cle = dayKey(aParis(iso))
      map.set(cle, [...(map.get(cle) ?? []), iso])
    }
    return map
  }, [dispos.data])

  /** L'API connaît la durée d'une session : elle fait l'heure de fin. */
  const duree = dispos.data?.durationMinutes ?? null
  const indicatif = dispos.isError || dispos.data?.scheduled === false
  const choisi = date ? new Date(`${date}T12:00:00`) : undefined
  const creneaux = date ? (parJour.get(date) ?? []) : []
  const jourLong = choisi
    ? choisi.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    : null

  const libelle = (iso: string) => {
    const d = new Date(iso)
    if (!duree) return heureFr(d)
    return `${heureFr(d)} – ${heureFr(new Date(d.getTime() + duree * 60_000))}`
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-6',
        !empile &&
          'sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-7 lg:grid-cols-1 xl:grid-cols-[auto_minmax(0,1fr)]',
      )}
    >
      <div className={cn('min-w-0', empile && 'mx-auto')}>
        <DatePicker
          mode="single"
          selected={choisi}
          month={mois}
          onMonthChange={setMois}
          onSelect={(d) => {
            if (!d) return
            const cle = dayKey(d)
            const premierCreneau = parJour.get(cle)?.[0]
            onPick({
              date: cle,
              slot: premierCreneau ? libelle(premierCreneau) : indicatif ? slot : '',
              startsAt: premierCreneau ?? (indicatif ? isoIndicatif(cle, slot) : ''),
            })
          }}
          disabled={
            indicatif
              ? { before: aujourdhui }
              : [{ before: aujourdhui }, (d: Date) => !parJour.has(dayKey(d))]
          }
          startMonth={aujourdhui}
          modifiers={
            indicatif
              ? undefined
              : { free: [...parJour.keys()].map((k) => new Date(`${k}T12:00:00`)) }
          }
          className="lf-rdp-resa"
        />
        {!indicatif && !dispos.isPending && parJour.size === 0 ? (
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Aucun créneau libre dans les prochaines semaines
            {chefName ? ` chez ${chefName}` : ''}. Essayez le mois suivant.
          </p>
        ) : (
          !indicatif && (
            <DayLegend className="mt-2" items={[{ tone: 'free', label: 'Jour avec des créneaux libres' }]} />
          )
        )}
      </div>

      <div className="min-w-0">
        {dispos.isPending && chefId ? (
          <div className="grid grid-cols-2 gap-2" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-cream-soft" />
            ))}
          </div>
        ) : indicatif ? (
          <>
            <label htmlFor="reservation-creneau" className="mb-2 block text-[13px] font-semibold text-navy">
              À quelle heure ?
            </label>
            <select
              id="reservation-creneau"
              value={slot}
              onChange={(e) =>
                onPick({
                  date,
                  slot: e.target.value,
                  startsAt: date ? isoIndicatif(date, e.target.value) : '',
                })
              }
              className="input-base"
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {chefName ?? 'Ce batch cooker'} n’a pas publié ses horaires : ces
              créneaux sont indicatifs, et l’heure sera confirmée avec vous.
            </p>
          </>
        ) : !date ? (
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Choisissez un jour marqué d’un point : ses créneaux libres s’afficheront ici.
          </p>
        ) : (
          <>
            <p className="mb-2.5 text-[13px] font-semibold text-navy">Créneaux libres le {jourLong}</p>
            <SlotPicker
              variante="tuiles"
              slots={creneaux}
              libelle={libelle}
              value={creneaux.find((iso) => libelle(iso) === slot) ?? null}
              onSelect={(iso) => onPick({ date, slot: libelle(iso), startsAt: iso })}
              empty="Plus aucun créneau ce jour-là."
            />
            {duree && (
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                La session dure {dureeFr(duree)}, le temps que demande la formule. Le batch
                cooker arrive à l’heure de début et repart à l’heure de fin.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
