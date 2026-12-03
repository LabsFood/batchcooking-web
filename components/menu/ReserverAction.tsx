'use client'

import { ArrowRight } from 'lucide-react'
import ReserveButton from '@/components/shared/ReserveButton'
import type { PublicServiceOffer, WeekCard } from '@/lib/api/menus'

/**
 * Le bouton final de la carte, côté public : la formule d'abord (sans elle,
 * ni créneau ni prix), puis aucun plat (à choisir avec le batch cooker) ou
 * exactement ceux qu'elle prévoit. Partagé par `/menu` et les vitrines.
 */
export function ReserverAction({
  menu,
  selected,
  offer,
  close,
}: {
  menu: WeekCard
  selected: string[]
  offer: PublicServiceOffer | null
  close: () => void
}) {
  const fixe = offer?.mealsIncluded ?? null
  const incomplet = fixe != null && selected.length > 0 && selected.length !== fixe
  return (
    // La carte se referme : sinon le dialog Radix bloque la modale de connexion.
    <ReserveButton
      meals={selected.join(',')}
      chef={menu.chef.id}
      offer={offer?.id}
      disabled={!offer || incomplet}
      className="text-xs"
      onClick={close}
    >
      {!offer
        ? 'Choisissez une formule'
        : incomplet
          ? `${selected.length}/${fixe} plats`
          : 'Réserver cette session'}
      <ArrowRight className="icon-arrow h-3.5 w-3.5" />
    </ReserveButton>
  )
}
