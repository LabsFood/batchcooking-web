'use client'

import DatePicker from '@/components/shared/DatePicker'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useRescheduleBusy } from '@/lib/api/bookings'
import { aParis, depuisParis, durationLabel } from '@/lib/time'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   Choisir le jour, puis l'heure de début d'un report (MajorD 17/12).

   L'heure est libre, à l'heure pile, de 8 h à 20 h : l'agenda du batch cooker
   n'est pas lu, c'est l'autre partie qui accepte ou non. Seules ses autres
   prestations barrent une heure — l'API refuserait (`CHEF_ALREADY_BOOKED`).
   Les jours hors de la fenêtre que l'API donne (`rescheduleWindow`) sont grisés.
   ───────────────────────────────────────────────────────────────────────────── */

export const HEURES = Array.from({ length: 13 }, (_, i) => 8 + i)

/** `jour` vient du calendrier ; `debut` et la fenêtre sont des instants. */
const debutDuJour = (d: Date) => {
  const j = new Date(d)
  j.setHours(0, 0, 0, 0)
  return j
}

const aHeure = (jour: Date, h: number) => {
  const d = new Date(jour)
  d.setHours(h, 0, 0, 0)
  return depuisParis(d)
}

export function ChoixJourHeure({
  side,
  bookingId,
  dureeMin,
  fenetre,
  jour,
  onJour,
  debut,
  onDebut,
  autre,
}: {
  side: 'client' | 'chef'
  bookingId: string
  dureeMin: number
  fenetre: { earliest: string; latest: string }
  jour: Date | null
  onJour: (d: Date | null) => void
  debut: Date | null
  onDebut: (d: Date | null) => void
  /** Le prénom de l'autre partie, pour l'info-bulle (« Camille dira si elle peut »). */
  autre: string
}) {
  const tot = new Date(fenetre.earliest)
  const tard = new Date(fenetre.latest)
  const du = jour ? debutDuJour(jour) : null
  const au = du ? new Date(du.getFullYear(), du.getMonth(), du.getDate() + 1) : null
  const occupe = useRescheduleBusy(
    side,
    bookingId,
    du && depuisParis(du).toISOString(),
    au && depuisParis(au).toISOString(),
  )

  const pris = occupe.data?.busy ?? []
  const heures = !du
    ? []
    : HEURES.map((h) => {
        const start = aHeure(du, h)
        const fin = new Date(start.getTime() + dureeMin * 60_000)
        const horsFenetre = start < tot || start > tard
        const chevauche = pris.some((p) => new Date(p.startsAt) < fin && new Date(p.endsAt) > start)
        return { h, start, horsFenetre, chevauche }
      })

  const fin = debut ? new Date(debut.getTime() + dureeMin * 60_000) : null

  return (
    <div>
      <DatePicker
        mode="single"
        selected={jour ?? undefined}
        onSelect={(d) => {
          onJour(d ?? null)
          onDebut(null)
        }}
        disabled={[{ before: debutDuJour(aParis(tot)) }, { after: aParis(tard) }]}
        startMonth={aParis(tot)}
        endMonth={aParis(tard)}
        className="mx-auto mt-3 w-fit"
      />
      {jour && (
        <div className="mt-3 border-t border-[rgba(31,42,55,0.07)] pt-3">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-navy">
            Heure de début
            <InfoPopover label="Comment choisir l’heure ?">
              Choisissez l’heure qui vous arrange : {autre} dira si c’est possible. Une heure barrée
              : le batch cooker a déjà une autre prestation à ce moment-là.
            </InfoPopover>
          </p>
          {occupe.isPending ? (
            <SkeletonGroup className="mt-2 grid grid-cols-5 gap-1.5">
              {HEURES.map((h) => (
                <Skeleton key={h} className="h-9 rounded-[10px]" />
              ))}
            </SkeletonGroup>
          ) : (
            <div
              className="mt-2 grid grid-cols-5 gap-1.5"
              role="radiogroup"
              aria-label="Heure de début"
            >
              {heures.map(({ h, start, horsFenetre, chevauche }) => {
                const choisie = debut?.getTime() === start.getTime()
                const off = horsFenetre || chevauche
                return (
                  <button
                    key={h}
                    type="button"
                    role="radio"
                    aria-checked={choisie}
                    disabled={off}
                    onClick={() => onDebut(start)}
                    title={chevauche ? 'Déjà une autre prestation' : undefined}
                    className={cn(
                      'h-9 rounded-[10px] border-[1.5px] text-[13px] font-semibold tabular-nums transition-colors',
                      choisie
                        ? 'border-navy bg-navy text-white'
                        : 'border-[rgba(31,42,55,0.16)] bg-paper text-navy hover:border-navy',
                      off &&
                        'cursor-not-allowed border-dashed bg-cream-soft text-ink-soft hover:border-[rgba(31,42,55,0.16)]',
                      chevauche && 'line-through',
                    )}
                  >
                    {h} h
                  </button>
                )
              })}
            </div>
          )}
          {debut && fin && (
            <p className="mt-2.5 text-[13px] text-ink-mid">
              Séance de {durationLabel(dureeMin)} :{' '}
              <strong className="font-semibold text-navy">
                {debut.toLocaleDateString('fr-FR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: 'Europe/Paris',
                })}
                , {aParis(debut).getHours()} h – {aParis(fin).getHours()} h
                {fin.getMinutes() ? String(fin.getMinutes()).padStart(2, '0') : ''}
              </strong>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
