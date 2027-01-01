/* ─────────────────────────────────────────────────────────────────────────────
   Dire un rythme, un jour et une heure des sessions régulières, à l'heure de Paris.
   Aucun import à l'exécution : le module se vérifie seul, hors de Next.
   ───────────────────────────────────────────────────────────────────────────── */

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const PARIS = { timeZone: 'Europe/Paris' } as const

/** « 1er janvier », jamais « 1 janvier ». */
const premier = (date: string) => date.replace(/\b1 (?=\p{L})/u, '1er ')

export const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** « Chaque semaine », « Toutes les 2 semaines ». */
export const rythmeLabel = (semaines: number) =>
  semaines === 1 ? 'Chaque semaine' : `Toutes les ${semaines} semaines`

/** « Chaque mercredi », « Un mercredi sur deux », « Un mercredi sur quatre ». */
export const jourDuRythme = (semaines: number, jour: number) =>
  semaines === 1
    ? `Chaque ${JOURS[jour]}`
    : `Un ${JOURS[jour]} sur ${semaines === 2 ? 'deux' : 'quatre'}`

/** Le nom du jour d'une série : « mercredi ». */
export const nomDuJour = (jour: number) => JOURS[jour]

/** « mercredi 20 janvier ». */
export const jourLong = (iso: string) =>
  premier(
    new Date(iso).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...PARIS,
    }),
  )

/** « 24 janvier ». */
export const jourSeul = (iso: string) =>
  premier(new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...PARIS }))

const heureDe = (minutes: number) => {
  const m = minutes % 60
  return `${Math.floor(minutes / 60) % 24} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`
}

const minutesDe = (iso: string) => {
  const [h, m] = new Date(iso)
    .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false, ...PARIS })
    .split(':')
    .map(Number)
  return h * 60 + m
}

/** « 9 h – 12 h ». */
export const heures = (debut: number, dureeMinutes: number) =>
  `${heureDe(debut)} – ${heureDe(debut + dureeMinutes)}`

export const creneau = (startsAt: string, endsAt: string) =>
  `${heureDe(minutesDe(startsAt))} – ${heureDe(minutesDe(endsAt))}`
