'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { MenuErreur, MenuSkeleton } from '@/components/client/ma-semaine/Etats'
import { PasserReservation } from '@/components/client/ma-semaine/PasserReservation'
import { useMealPlan } from '@/lib/api/meal-plan'

export default function PasserReservationPage() {
  const router = useRouter()
  const menu = useMealPlan()
  const sansMenu = menu.isSuccess && !menu.data.plan
  useEffect(() => {
    if (sansMenu) router.replace('/espace-client/ma-semaine')
  }, [sansMenu, router])

  if (menu.isLoadingError) return <MenuErreur error={menu.error} onRetry={() => menu.refetch()} />
  if (!menu.data?.plan) return <MenuSkeleton />
  return <PasserReservation plan={menu.data.plan} derniere={menu.data.lastSession} />
}
