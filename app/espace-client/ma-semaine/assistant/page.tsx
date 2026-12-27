'use client'

import Link from 'next/link'
import { AssistantMenu } from '@/components/client/ma-semaine/assistant/AssistantMenu'
import { MenuErreur, MenuSkeleton } from '@/components/client/ma-semaine/Etats'
import { useMealPlan } from '@/lib/api/meal-plan'

export default function AssistantMenuPage() {
  const menu = useMealPlan()
  if (menu.isPending) return <MenuSkeleton />
  if (menu.isLoadingError) return <MenuErreur error={menu.error} onRetry={() => menu.refetch()} />
  if (!menu.data.plan) {
    return (
      <div className="panel mx-auto max-w-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-navy">D’abord un batch cooker</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-mid">
          L’assistant compose avec les plats du batch cooker que vous choisissez. Commencez par là,
          il prend la suite.
        </p>
        <Link href="/espace-client/ma-semaine" className="btn btn-navy mt-5">
          Choisir un batch cooker
        </Link>
      </div>
    )
  }
  return <AssistantMenu plan={menu.data.plan} derniere={menu.data.lastSession} />
}
