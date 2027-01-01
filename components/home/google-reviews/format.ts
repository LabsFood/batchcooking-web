/** Mise en forme des avis Google, sans JSX. */

const MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long', year: 'numeric' })

/** « décembre 2026 » : le mois de publication de l'avis. */
export const moisDePublication = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? undefined : MOIS.format(d)
}

/** « 4,9 » : une décimale, à la française. */
export const noteFr = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Toutes les 6 s quand personne ne touche au carrousel. */
export const DEFILEMENT_MS = 6000
