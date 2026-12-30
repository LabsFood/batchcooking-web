import { describe, expect, it } from 'vitest'
import type { Booking } from '@/lib/api/bookings'
import { moisDe, moisPrecedent } from '@/lib/chef/mois'
import { avantQuand, dureeDite, heureDite } from '@/lib/chef/moments'
import { jourDeParis, jourEntier, joursAvant } from '@/lib/client/jours'
import { repasParSemaine } from '@/lib/client/repas-par-semaine'
import { creneau, jourDuRythme, jourLong } from '@/lib/client/series'
import { sections } from '@/lib/sessions/liste'
import { ARRIVEE_HEURES, deHeureAHeure, finDeSession } from '@/lib/api/quotes'
import { weekLabel } from '@/lib/api/menus'
import { minutesOf } from '@/lib/api/agenda'
import { estAncienne } from '@/lib/sessions/recentes'
import { aParis, atTime, dayKey, depuisParis } from '@/lib/time'

/** L'horloge des tests est à New York (`vitest.config.mts`). */
const minuitPasse = '2026-12-31T23:30:00.000Z' // 1er janvier, 0 h 30 à Paris.

describe('les dates, vues de l’étranger', () => {
  it('restent à l’heure de Paris', () => {
    expect(new Date(minuitPasse).getHours()).toBe(18)
    expect(jourDeParis(minuitPasse)).toBe('2027-01-01')
    expect(moisDe(minuitPasse)).toBe('2027-01')
    expect(jourLong(minuitPasse)).toBe('vendredi 1er janvier')
    expect(heureDite('2027-01-12T08:00:00.000Z')).toBe('9 h')
    expect(creneau('2027-07-12T07:30:00.000Z', '2027-07-12T10:00:00.000Z')).toBe('9 h 30 – 12 h')
  })

  it('comptent les jours sans se tromper au changement d’heure', () => {
    const veille = new Date('2027-03-27T12:00:00.000Z')
    expect(joursAvant('2027-03-29', veille)).toBe(2)
    expect(avantQuand('2027-03-28T10:00:00.000Z', veille)).toBe('demain 12 h')
  })

  it('se disent en français', () => {
    expect(jourEntier('2027-03-01')).toBe('lundi 1er mars')
    expect(dureeDite(45)).toBe('45 min')
    expect(dureeDite(125)).toBe('2 h 05')
    expect(deHeureAHeure('10:30', finDeSession('10:30'))).toBe('de 10\u00a0h\u00a030 à 14\u00a0h\u00a030')
    expect(deHeureAHeure('09:00', '13:00')).toBe('de 9\u00a0h à 13\u00a0h')
    expect(deHeureAHeure(null, null)).toBe('')
    expect([ARRIVEE_HEURES[0], ARRIVEE_HEURES.at(-1)]).toEqual(['08', '19'])
    expect(moisPrecedent('2027-01')).toBe('2026-12')
    expect(jourDuRythme(2, 2)).toBe('Un mercredi sur deux')
  })
})

describe('les calendriers, vus de l’étranger', () => {
  it('posent un créneau à sa place, et enregistrent l’heure de Paris', () => {
    const instant = '2027-01-12T08:00:00.000Z' // 9 h à Paris, 3 h à New York.
    expect(minutesOf(instant)).toBe(9 * 60)
    expect(dayKey(aParis(instant))).toBe('2027-01-12')
    expect(atTime(new Date(2027, 0, 12), '09:00').toISOString()).toBe(instant)
    expect(atTime(new Date(2027, 6, 12), '09:30').toISOString()).toBe('2027-07-12T07:30:00.000Z')
  })

  it('tiennent autour des changements d’heure, de Paris comme d’ici', () => {
    // Paris change les 28/03 et 31/10/2027, New York les 14/03 et 07/11.
    for (const jour of ['2027-03-14', '2027-03-28', '2027-10-31', '2027-11-07']) {
      for (const heure of ['00:00', '09:00', '18:00', '23:00']) {
        const [h] = heure.split(':').map(Number)
        const [a, m, j] = jour.split('-').map(Number)
        const cadran = aParis(depuisParis(new Date(a, m - 1, j, h)))
        expect([dayKey(cadran), cadran.getHours()]).toEqual([jour, h])
      }
    }
  })

  it('la semaine d’un menu garde ses jours', () => {
    expect(weekLabel({ start: '2026-10-05', end: '2026-10-11' })).toBe('du 5 au 11 octobre')
    expect(weekLabel({ start: '2026-10-26', end: '2026-11-01' })).toBe('du 26 octobre au 1 novembre')
  })
})

describe('« Mes sessions »', () => {
  const session = (over: object) =>
    ({ status: 'completed', amountTtc: 0, startsAt: '2026-10-01T08:00:00.000Z', ...over }) as unknown as Booking
  const maintenant = Date.parse('2026-12-27T12:00:00.000Z')

  it('cache ce qui a plus de 60 jours, sauf ce qui attend encore quelque chose', () => {
    expect(estAncienne(session({}), maintenant)).toBe(true)
    expect(estAncienne(session({ startsAt: '2026-11-15T08:00:00.000Z' }), maintenant)).toBe(false)
    expect(estAncienne(session({ status: 'disputed' }), maintenant)).toBe(false)
  })

  it('range les passées par mois, la plus récente d’abord', () => {
    const vues = sections(
      [
        session({ id: 'a' }),
        session({ id: 'b', startsAt: '2026-11-15T08:00:00.000Z' }),
        session({ id: 'c', status: 'confirmed', startsAt: '2027-02-01T08:00:00.000Z' }),
      ],
      'prochaines',
      (b) => b.amountTtc,
    )
    expect(vues.aVenir).toHaveLength(1)
    expect(vues.passees.map((m) => m.mois)).toEqual(['novembre 2026', 'octobre 2026'])
  })
})

describe('les repas cuisinés par semaine', () => {
  it('ne perd aucun jour entre deux semaines', () => {
    const maintenant = new Date('2026-12-27T12:00:00.000Z')
    // Une session par jour pendant 49 jours : 7 par semaine, partout.
    const sessions = Array.from({ length: 49 }, (_, i) =>
      ({
        startsAt: new Date(maintenant.getTime() - i * 86_400_000).toISOString(),
        meals: [{ portions: 1 }],
      }) as Booking,
    )
    expect(repasParSemaine(sessions, maintenant).map((s) => s.meals)).toEqual([7, 7, 7, 7, 7, 7, 7])
  })
})
