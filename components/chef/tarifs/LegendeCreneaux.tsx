import { offerDuration } from '@/lib/api/service-offers'

/* La légende de la partie « Agenda » : ce que la durée d'une offre fait aux
   créneaux, montré sur une matinée d'exemple. Le calcul est celui de
   l'agenda : une session ne commence que là où sa durée entière est libre. */

/** La matinée d'exemple : 9 h – 13 h. */
const DEBUT = 9 * 60
const FIN = 13 * 60
const PLAGE = FIN - DEBUT

const heure = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}

export function LegendeCreneaux({ minutes }: { minutes: number }) {
  const tient = minutes <= PLAGE
  const dernierDebut = FIN - minutes
  const pct = (m: number) => `${(m / PLAGE) * 100}%`

  return (
    <figure className="mt-5 rounded-xl bg-cream-soft p-4">
      <figcaption className="text-[13px] font-semibold text-navy">
        Comment ça se traduit dans votre agenda
      </figcaption>

      {/* La matinée : la plage libre, le temps bloqué, et les heures de début possibles. */}
      <div aria-hidden className="mt-4">
        <div className="relative h-9 overflow-hidden rounded-lg bg-cream-deep">
          {tient && (
            <span
              className="absolute inset-y-1.5 left-1.5 rounded-md bg-navy"
              style={{ width: `calc(${pct(minutes)} - 0.75rem)` }}
            />
          )}
        </div>
        {/* Sous la barre : la fenêtre où une session peut commencer. Un point si
            elle ne peut commencer qu'à 9 h. */}
        <div className="relative mt-1.5 h-1.5">
          {tient && (
            <span
              className="absolute inset-y-0 left-0 min-w-1.5 rounded-full bg-amber"
              style={{ width: pct(dernierDebut - DEBUT) }}
            />
          )}
        </div>
        <div className="mt-1 flex justify-between text-xs tabular-nums text-ink-soft">
          <span>{heure(DEBUT)}</span>
          <span>{heure(DEBUT + PLAGE / 2)}</span>
          <span>{heure(FIN)}</span>
        </div>
      </div>

      <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-mid">
        <li className="flex items-start gap-2.5">
          <span aria-hidden className="mt-0.5 h-3 w-3 shrink-0 rounded-sm bg-cream-deep ring-1 ring-inset ring-[rgba(31,42,55,0.12)]" />
          <span>
            <strong className="font-semibold text-navy">Vos disponibilités</strong>, ici une
            matinée de {heure(DEBUT)} à {heure(FIN)}.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span aria-hidden className="mt-0.5 h-3 w-3 shrink-0 rounded-sm bg-navy" />
          <span>
            <strong className="font-semibold text-navy">Le temps bloqué</strong> quand un
            client réserve cette offre : {offerDuration(minutes)}, d’un seul tenant.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span aria-hidden className="mt-[5px] h-1.5 w-3 shrink-0 rounded-full bg-amber" />
          <span>
            <strong className="font-semibold text-navy">Les heures de début proposées</strong>{' '}
            au client :{' '}
            {!tient
              ? `aucune, ${offerDuration(minutes)} ne tiennent pas dans cette matinée.`
              : dernierDebut === DEBUT
                ? `seulement ${heure(DEBUT)}, la matinée entière y passe.`
                : `de ${heure(DEBUT)} à ${heure(dernierDebut)}.`}
          </span>
        </li>
      </ul>

      <p className="mt-3 text-xs leading-relaxed text-ink-soft">
        Le client choisit une heure de début, puis tout le créneau se bloque. Plus
        l’offre est longue, moins vous avez d’horaires à proposer.
      </p>
    </figure>
  )
}
