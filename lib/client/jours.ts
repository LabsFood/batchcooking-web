/* Un jour de calendrier (`AAAA-MM-JJ`), sans heure ni fuseau, dit en français. */

const midi = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`)
const dire = (ymd: string, options: Intl.DateTimeFormatOptions) =>
  midi(ymd)
    .toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' })
    .replace(/(^| )1 /, '$11er ')

/** « lundi 14 décembre ». */
export const jourEntier = (ymd: string) =>
  dire(ymd, { weekday: 'long', day: 'numeric', month: 'long' })

/** « jeu. 17 déc. ». */
export const jourCourt = (ymd: string) =>
  dire(ymd, { weekday: 'short', day: 'numeric', month: 'short' })

/** « 14 déc. ». */
export const jourMois = (ymd: string) => dire(ymd, { day: 'numeric', month: 'short' })

/** Le jour de Paris d'un instant de l'API. */
export const jourDeParis = (instant: string | Date) =>
  new Date(instant).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' })

/** Combien de jours d'ici là : 0 aujourd'hui, 1 demain, négatif si c'est passé. */
export const joursAvant = (ymd: string, maintenant = new Date()) =>
  Math.round((midi(ymd).getTime() - midi(jourDeParis(maintenant)).getTime()) / 86_400_000)
