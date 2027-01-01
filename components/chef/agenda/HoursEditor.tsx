'use client'

import { useState } from 'react'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import { Card, Empty } from '@/components/chef/ChefPage'
import { TimeRange } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import {
  overlaps,
  rangeLabel,
  toMinutes,
  useAvailability,
  useSaveAvailability,
  weekdayLabel,
  weeklyHours,
  WEEKDAYS,
  type WeeklySlot,
} from '@/lib/api/agenda'
import { apiMessage } from '@/lib/api/messages'

/**
 * La semaine type.
 *
 * On édite une copie, et on envoie tout d'un bloc avec le `version` relu :
 * c'est ce que `PUT /chef/availability` attend, et c'est ce qui protège d'un
 * enregistrement venu d'un autre onglet.
 */
export function HoursEditor() {
  const toast = useToast()
  const query = useAvailability()
  const save = useSaveAvailability()

  const serveur = query.data
  const [brouillon, setBrouillon] = useState<WeeklySlot[] | null>(null)
  const weekly = brouillon ?? serveur?.weekly ?? []
  const modifie = brouillon !== null

  const [jour, setJour] = useState(0)
  const [plage, setPlage] = useState({ from: '09:00', to: '13:00' })

  if (query.isPending) {
    return (
      <SkeletonGroup>
        <SkeletonCard className="h-64 rounded-2xl" />
      </SkeletonGroup>
    )
  }

  const chevauche = (s: WeeklySlot) =>
    weekly.some(
      (x) =>
        x.weekday === s.weekday &&
        x !== s &&
        overlaps(
          { startMinute: s.startMinute, endMinute: s.endMinute },
          { startMinute: x.startMinute, endMinute: x.endMinute },
        ),
    )

  const nouveau: WeeklySlot = {
    weekday: jour,
    startMinute: toMinutes(plage.from),
    endMinute: toMinutes(plage.to),
  }
  const invalide = nouveau.endMinute <= nouveau.startMinute || chevauche(nouveau)

  /** Une ligne par jour de la semaine : la trame se lit comme un planning. */
  const parJour = WEEKDAYS.map((_, i) => ({
    weekday: i,
    slots: weekly
      .filter((s) => s.weekday === i)
      .sort((a, b) => a.startMinute - b.startMinute),
  }))

  return (
    <Card title="Ma semaine type">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Les heures où un client peut vous réserver. Vous les ajustez ensuite jour
        par jour, dans le panneau d’une journée.
      </p>

      {weekly.length === 0 ? (
        <Empty text="Aucun créneau. Personne ne peut vous réserver." />
      ) : (
        <ul className="mt-3 space-y-1">
          {parJour.map(({ weekday, slots }) => (
            <li
              key={weekday}
              className={`flex items-start gap-2 rounded-xl px-3 py-2 text-[13px] ${
                slots.length === 0 ? '' : 'bg-cream-soft'
              }`}
            >
              <span
                className={`w-20 shrink-0 font-semibold ${
                  slots.length === 0 ? 'text-ink-soft' : 'text-navy'
                }`}
              >
                {weekdayLabel(weekday)}
              </span>
              {slots.length === 0 ? (
                <span className="text-ink-soft">Repos</span>
              ) : (
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  {slots.map((s, i) => (
                    <span key={`${s.startMinute}-${i}`} className="flex items-center gap-2">
                      <span className="flex-1 tabular-nums text-ink-mid">
                        {rangeLabel(s.startMinute, s.endMinute)}
                      </span>
                      <button
                        onClick={() => setBrouillon(weekly.filter((x) => x !== s))}
                        aria-label={`Retirer ${weekdayLabel(weekday)} ${rangeLabel(s.startMinute, s.endMinute)}`}
                        className="shrink-0 text-ink-soft hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-2 text-[12px] text-ink-soft">
        {weeklyHours(weekly).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h par
        semaine
      </p>

      {/* Ajouter un créneau */}
      <div className="mt-4 border-t border-[rgba(31,42,55,0.07)] pt-4">
        <label className="block">
          <span className="mb-1 block text-xs text-ink-soft">Jour</span>
          <select
            value={jour}
            onChange={(e) => setJour(Number(e.target.value))}
            className="input-base py-2"
          >
            {WEEKDAYS.map((j, i) => (
              <option key={j} value={i}>
                {j}
              </option>
            ))}
          </select>
        </label>
        <TimeRange
          idPrefix="semaine"
          from={plage.from}
          to={plage.to}
          onChange={setPlage}
          className="mt-2"
        />
        <button
          onClick={() => setBrouillon([...weekly, nouveau])}
          disabled={invalide}
          className="btn btn-outline mt-2 w-full justify-center text-xs disabled:opacity-55"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter ce créneau
        </button>
        {chevauche(nouveau) && nouveau.endMinute > nouveau.startMinute && (
          <p className="mt-1.5 text-[12px] text-amber-ink">
            Ce créneau en chevauche un autre le {weekdayLabel(jour).toLowerCase()} : il ne
            peut pas être enregistré.
          </p>
        )}
      </div>

      {modifie && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[rgba(31,42,55,0.07)] pt-4">
          <button
            onClick={() =>
              save.mutate(
                {
                  weekly,
                  exceptions: serveur?.exceptions ?? [],
                  version: serveur?.version,
                },
                {
                  onSuccess: () => {
                    setBrouillon(null)
                    toast.success('Horaires enregistrés')
                  },
                  onError: (e) =>
                    toast.error(
                      'Les horaires n’ont pas été enregistrés',
                      apiMessage(e),
                    ),
                },
              )
            }
            disabled={save.isPending}
            className="btn btn-primary flex-1 justify-center text-xs"
          >
            {save.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden />
            )}
            Enregistrer
          </button>
          <button onClick={() => setBrouillon(null)} className="btn btn-outline text-xs">
            Annuler
          </button>
        </div>
      )}
    </Card>
  )
}
