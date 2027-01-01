import type { decrireCartes } from './cartes'
import type { useEtatEnregistrement } from './useEtatEnregistrement'
import type { FicheRecette } from './useFicheRecette'

/** Ce que chaque carte du formulaire reçoit. */
export type Fiche = FicheRecette &
  ReturnType<typeof decrireCartes> &
  ReturnType<typeof useEtatEnregistrement>
