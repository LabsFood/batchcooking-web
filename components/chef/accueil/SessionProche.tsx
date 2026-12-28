import Link from 'next/link'
import { Clock } from 'lucide-react'
import type { ChefToday } from '@/lib/api/chef-assistant'
import { dureeDite, heureDite, jourDit } from '@/lib/chef/moments'
import { jourDeParis, joursAvant } from '@/lib/client/jours'

/** « four et 2 plaques », « 1 plaque » ; vide quand rien ne chauffe. */
export const feux = (plan: { usesOven: boolean; burners: number }) =>
  [plan.usesOven && 'four', plan.burners > 0 && `${plan.burners} plaque${plan.burners > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(' et ')

/** La session du jour ou du lendemain, et son plan en une ligne. */
export function SessionProche({
  session,
  maintenant,
}: {
  session: NonNullable<ChefToday['session']>
  maintenant: Date
}) {
  const jours = joursAvant(jourDeParis(session.startsAt), maintenant)
  const { plan, dishes } = session
  const resume = [
    `${dishes} plat${dishes > 1 ? 's' : ''}`,
    plan && plan.minutes > 0 && `environ ${dureeDite(plan.minutes)}`,
    plan && feux(plan),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section aria-labelledby="session-proche">
      <h2 id="session-proche" className="mb-2 text-sm font-semibold text-navy">
        {jours <= 0 ? 'Votre session du jour' : jours === 1 ? 'Demain' : jourDit(session.startsAt)}
        <span className="font-normal text-ink-mid"> à {heureDite(session.startsAt)}</span>
      </h2>
      <div className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5 lg:px-6">
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-snug text-navy">
            Plan de session{session.client ? ` · ${session.client}` : ''}
          </p>
          <p className="mt-0.5 text-sm tabular-nums text-ink-mid">
            {dishes > 0 ? resume : 'Aucun plat choisi pour l’instant'}
          </p>
          {plan?.overrun && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-amber-ink">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Fin prévue vers {heureDite(plan.endsAt)}, après l’heure réservée.
            </p>
          )}
        </div>
        <Link
          href={`/espace-chef/prestations?prestation=${session.bookingId}${dishes > 0 ? '&voir=plan' : ''}`}
          className="btn btn-outline"
        >
          {dishes > 0 ? 'Voir le plan' : 'Voir la prestation'}
        </Link>
      </div>
    </section>
  )
}
