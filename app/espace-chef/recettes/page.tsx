'use client'

import { Onglets } from '@/components/shared/Onglets'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import ChefPage from '@/components/chef/ChefPage'
import ChefPageSkeleton from '@/components/chef/ChefPageSkeleton'
import ApprovalGate from '@/components/chef/ApprovalGate'
import ExpressDishesToDecide from '@/components/chef/recipes/ExpressDishesToDecide'
import { useDishes, useMenus, useOffers } from '@/lib/api/chef-catalog'
import type { Tab } from '@/components/chef/recipes/catalogue/constantes'
import { DishesTab } from '@/components/chef/recipes/catalogue/DishesTab'
import { MenusTab } from '@/components/chef/recipes/catalogue/MenusTab'
import { OffersSection } from '@/components/chef/recipes/catalogue/Offres'
import { SuggestionsTab } from '@/components/chef/recipes/catalogue/Suggestions'

export default function RecettesPage() {
  return (
    <Suspense fallback={<ChefPageSkeleton />}>
      <Recettes />
    </Suspense>
  )
}

function Recettes() {
  // L'alerte « proposition qui vous attend » arrive ici avec `?onglet=propositions`.
  const demande = useSearchParams().get('onglet') === 'propositions' ? 'suggestions' : 'dishes'
  const [choisi, setTab] = useState<Tab | null>(null)
  const tab = choisi ?? demande
  const dishes = useDishes()
  const menus = useMenus()
  const offers = useOffers()
  const nOffres = (offers.data?.dishes?.length ?? 0) + (offers.data?.menus?.length ?? 0)
  // Les plats archivés (02/12) sont rangés en bas de « Mes plats » : ils ne
  // comptent plus et ne se choisissent plus dans une carte.
  const actifs = dishes.data?.filter((d) => d.status !== 'archived')

  const TABS: { id: Tab; label: string; count?: number }[] = [
    { id: 'dishes', label: 'Mes plats', count: actifs?.length },
    { id: 'menus', label: 'Mes menus', count: menus.data?.length },
    {
      id: 'suggestions',
      label: 'Propositions Lab’s Food',
      count: nOffres > 0 ? nOffres : undefined,
    },
  ]

  return (
    <ChefPage
      title="Menus et recettes"
      subtitle="Vos plats, vos cartes, et ce que Lab’s Food vous propose."
    >
      <div className="space-y-6">
        <ApprovalGate quoi="Vos plats et vos menus s’écrivent" />

        <Onglets label="Catalogue" value={tab} onChange={setTab} items={TABS} />

        {/* Sur-mesure (15/11) : les plats express d'une demande, à garder ou retirer. */}
        <ExpressDishesToDecide />

        {tab === 'dishes' && <DishesTab query={dishes} />}
        {tab === 'menus' && <MenusTab query={menus} dishes={actifs ?? []} />}
        {tab === 'suggestions' && (
          <div className="space-y-10">
            <OffersSection />
            <SuggestionsTab />
          </div>
        )}
      </div>
    </ChefPage>
  )
}
