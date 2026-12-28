'use client'

import { Commencer } from '@/components/client/ma-semaine/Commencer'
import { MenuErreur, MenuSkeleton } from '@/components/client/ma-semaine/Etats'
import { MenuSemaine } from '@/components/client/ma-semaine/MenuSemaine'
import { useMealPlan } from '@/lib/api/meal-plan'

/** Votre menu de la semaine : il arrive rempli, le client l'ajuste, puis réserve. */
export default function MaSemainePage() {
  const menu = useMealPlan()
  if (menu.isPending) return <MenuSkeleton />
  if (menu.isLoadingError) return <MenuErreur error={menu.error} onRetry={() => menu.refetch()} />
  const { plan, lastSession } = menu.data
  return plan ? <MenuSemaine plan={plan} /> : <Commencer derniere={lastSession} />
}
