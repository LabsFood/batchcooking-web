import { platsLabel } from '@/lib/api/service-offers'

/* ─────────────────────────────────────────────────────────────────────────────
   Réserver sans plat reste possible, mais jamais par mégarde (cahier du 23/12).

   Une formule choisie, le bouton réservait aussitôt : les plats étaient plus bas,
   hors de l'écran. Il dit maintenant combien il en reste, et « Je choisis plus
   tard » est un geste à part. L'API, elle, accepte toujours zéro plat.
   ───────────────────────────────────────────────────────────────────────────── */

/** Ce que le bouton attend encore, ou `null` : rien, on peut réserver. */
export function platsManquants(
  /** Le nombre de plats de la formule ; `null` : elle n'en fixe pas. */
  fixe: number | null,
  choisis: number,
  /** Le client a dit « Je choisis plus tard », ou la carte n'a aucun plat. */
  plusTard: boolean,
): string | null {
  if (choisis === 0) {
    if (plusTard) return null
    return fixe != null ? `Encore ${platsLabel(fixe)} à choisir` : 'Choisissez vos plats'
  }
  if (fixe == null || choisis === fixe) return null
  return choisis < fixe
    ? `Encore ${platsLabel(fixe - choisis)} à choisir`
    : `${platsLabel(fixe)} au plus`
}

/** Le titre « Choisissez vos plats » de la carte ouverte (`MenuDialog`). */
export const ANCRE_PLATS = 'plats-de-la-carte'

/** Une formule choisie, on descend aux plats : ils sont souvent hors de l'écran. */
export function descendreAuxPlats() {
  document.getElementById(ANCRE_PLATS)?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}
