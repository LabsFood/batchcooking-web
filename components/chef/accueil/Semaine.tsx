import Link from 'next/link'
import { hour, isBookingOpen, type Booking } from '@/lib/api/bookings'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { cn } from '@/lib/utils'
import { aParis } from '@/lib/time'

const memeJour = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/**
 * Les sept prochains jours. Pas un agenda de plus : la réponse à « quels jours
 * suis-je pris cette semaine ? », lisible sans ouvrir l'agenda.
 */
export function Semaine({
  prestations,
  maintenant,
  loading,
}: {
  prestations: Booking[]
  maintenant: Date
  loading: boolean
}) {
  const auj = aParis(maintenant)
  const jours = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() + i)
    return {
      d,
      du: prestations
        .filter((b) => isBookingOpen(b) && memeJour(aParis(b.startsAt), d))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    }
  })

  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Vos sept prochains jours</h2>
        <Link href="/espace-chef/agenda" className="panel-link hit">
          Agenda
        </Link>
      </div>
      <div className="p-5 pt-4 lg:p-6 lg:pt-4">
        {loading ? (
          <SkeletonGroup className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </SkeletonGroup>
        ) : (
          <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {jours.map(({ d, du }, i) => {
              const pris = du.length > 0
              return (
                <li
                  key={d.toISOString()}
                  className={cn(
                    'flex min-h-[4.5rem] flex-col rounded-xl p-2 text-center sm:min-h-28 sm:p-2.5 sm:text-left',
                    pris ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid',
                  )}
                >
                  <span className={cn('text-xs', pris ? 'text-white/70' : 'text-ink-soft')}>
                    {i === 0
                      ? 'Auj.'
                      : d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                  </span>
                  <span
                    className={cn(
                      'font-display text-lg font-bold leading-tight tabular-nums',
                      pris ? 'text-white' : 'text-navy',
                    )}
                  >
                    {d.getDate()}
                  </span>
                  {pris ? (
                    <span className="mt-auto pt-1.5">
                      {/* Étroit : un point par prestation. L'heure ne tient pas dans 40 px. */}
                      <span className="flex justify-center gap-1 sm:hidden" aria-hidden>
                        {du.slice(0, 3).map((b) => (
                          <span key={b.id} className="h-1.5 w-1.5 rounded-full bg-amber" />
                        ))}
                      </span>
                      <span className="sr-only sm:not-sr-only sm:block sm:space-y-1">
                        {du.slice(0, 2).map((b) => (
                          <span key={b.id} className="block text-xs leading-tight">
                            <span className="block font-semibold tabular-nums text-amber">
                              {hour(b.startsAt)}
                            </span>
                            <span className="block truncate text-white/80">
                              {b.client?.name ?? 'Client'}
                            </span>
                          </span>
                        ))}
                      </span>
                    </span>
                  ) : (
                    <span className="sr-only">Libre</span>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )
}
