'use client'

import { ArrowRight } from 'lucide-react'
import ReserveButton from '@/components/shared/ReserveButton'
import type { PublicServiceOffer, WeekCard } from '@/lib/api/menus'
import { platsManquants } from '@/lib/menu/plats-restants'

/**
 * Le bouton final de la carte, côté public : la formule d'abord (sans elle,
 * ni créneau ni prix), puis exactement les plats qu'elle prévoit, ou aucun si le
 * client a dit « Je choisis plus tard ». Partagé par `/menu` et les vitrines.
 */
export function ReserverAction({
  menu,
  selected,
  offer,
  plusTard,
  close,
}: {
  menu: WeekCard
  selected: string[]
  offer: PublicServiceOffer | null
  plusTard: boolean
  close: () => void
}) {
  const manque = offer ? platsManquants(offer.mealsIncluded ?? null, selected.length, plusTard) : null
  return (
    // La carte se referme : sinon le dialog Radix bloque la modale de connexion.
    <ReserveButton
      meals={selected.join(',')}
      chef={menu.chef.id}
      offer={offer?.id}
      disabled={!offer || manque !== null}
      className="text-xs"
      onClick={close}
    >
      {!offer ? 'Choisissez une formule' : (manque ?? 'Réserver cette session')}
      <ArrowRight className="icon-arrow h-3.5 w-3.5" />
    </ReserveButton>
  )
}
