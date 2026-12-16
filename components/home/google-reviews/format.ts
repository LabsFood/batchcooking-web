/** Mise en forme des avis Google, sans JSX. */

const MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

/** « novembre 2026 » : Google ne donne que le mois et l'année de la visite. */
export const moisDeVisite = (v: { annee: number; mois: number }) =>
  MOIS.format(new Date(v.annee, v.mois - 1, 1))

/** « 4,9 » : une décimale, à la française. */
export const noteFr = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Toutes les 6 s quand personne ne touche au carrousel. */
export const DEFILEMENT_MS = 6000
