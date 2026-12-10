import { useSyncExternalStore } from 'react'

const rienAEcouter = () => () => {}

/**
 * `false` au rendu serveur et pendant l'hydratation, `true` ensuite.
 *
 * Pour ce qui dépend de la date du jour sur une page construite d'avance : le
 * HTML de /menu est figé au build, la semaine qu'il annonce n'est plus celle du
 * visiteur quelques jours plus tard, et React signale l'écart (erreur #418, vue
 * dans PostHog sur /menu). On montre un squelette, puis la vraie date.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    rienAEcouter,
    () => true,
    () => false,
  )
}
