'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { MissionDetail } from '@/components/chef/prestation/MissionDetail'
import { PlanDeSession } from '@/components/chef/prestation/PlanDeSession'
import { ListePrestations } from '@/components/chef/prestation/ListePrestations'

export default function ChefMissionsPage() {
  return (
    <Suspense fallback={null}>
      <Prestations />
    </Suspense>
  )
}

/*
 * Le détail a sa propre adresse (`?prestation=<id>`, refonte du 01/12) : le
 * bouton retour du navigateur revient à la liste, filtres compris. Son plan de
 * session aussi (`&voir=plan`).
 */
function Prestations() {
  const router = useRouter()
  const params = useSearchParams()
  const openId = params.get('prestation')
  const voir = params.get('voir')
  const aller = (id: string | null, vue: string | null, scroll = true) => {
    const url = new URL(window.location.href)
    for (const [cle, valeur] of [['prestation', id], ['voir', vue]] as const) {
      if (valeur) url.searchParams.set(cle, valeur)
      else url.searchParams.delete(cle)
    }
    router.push(`${url.pathname}${url.search}`, { scroll })
  }

  if (openId && voir === 'plan')
    return <PlanDeSession id={openId} onBack={() => aller(openId, null)} />
  if (openId)
    return (
      <MissionDetail
        id={openId}
        onBack={() => aller(null, null, false)}
        onPlan={() => aller(openId, 'plan')}
        voirCourses={voir === 'courses'}
      />
    )
  return <ListePrestations ouvrir={(id) => aller(id, null)} />
}
