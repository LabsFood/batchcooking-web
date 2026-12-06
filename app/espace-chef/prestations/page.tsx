'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { MissionDetail } from '@/components/chef/prestation/MissionDetail'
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
 * bouton retour du navigateur revient à la liste, filtres compris.
 */
function Prestations() {
  const router = useRouter()
  const params = useSearchParams()
  const openId = params.get('prestation')
  const ouvrir = (id: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('prestation', id)
    router.push(`${url.pathname}${url.search}`, { scroll: true })
  }
  const fermer = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete('prestation')
    router.push(`${url.pathname}${url.search}`, { scroll: false })
  }

  if (openId) return <MissionDetail id={openId} onBack={fermer} />
  return <ListePrestations ouvrir={ouvrir} />
}
