/* Une heure, une durée, une échéance, dites comme on les dit en cuisine. Heure de Paris. */

import { jourCourt, jourDeParis, joursAvant } from '@/lib/client/jours'

/** « 9 h », « 9 h 10 » ; `plein` : « 9 h 00 », pour une colonne d'heures. */
export function heureDite(iso: string, plein = false): string {
  const [h, m] = new Date(iso)
    .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
    .split(':')
  return m === '00' && !plein ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

/** « 45 min », « 2 h 40 ». */
export function dureeDite(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/** « jeu. 24 déc. ». */
export const jourDit = (iso: string) => jourCourt(jourDeParis(iso))

/** « ce soir », « aujourd’hui 18 h », « demain 12 h », « jeu. 24 déc. à 12 h ». */
export function avantQuand(iso: string, maintenant: Date): string {
  const jours = joursAvant(jourDeParis(iso), maintenant)
  if (jours <= 0) return `aujourd’hui ${heureDite(iso)}`
  if (jours === 1) return `demain ${heureDite(iso)}`
  return `le ${jourDit(iso)} à ${heureDite(iso)}`
}
