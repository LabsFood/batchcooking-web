import { bookingPortions, type Booking } from '@/lib/api/bookings'

const SEMAINE = 7 * 86_400_000

/** Les sept dernières semaines, et ce qui y a été cuisiné (une portion = un repas). */
export function repasParSemaine(prestations: Booking[], maintenant: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    // Bout à bout : chaque semaine commence où la précédente finit, aucun jour ne se perd.
    const fin = maintenant.getTime() - (6 - i) * SEMAINE
    return {
      week: new Date(fin).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Europe/Paris',
      }),
      meals: prestations
        .filter((b) => {
          const t = new Date(b.startsAt).getTime()
          return t > fin - SEMAINE && t <= fin
        })
        .reduce((n, b) => n + bookingPortions(b), 0),
    }
  })
}
