'use client'

import { useState } from 'react'
import DeleteMyAccount from '@/components/client/DeleteMyAccount'
import { useChefSubscription } from '@/lib/api/chef-subscription'
import { PauseDialog } from './PauseDialogs'

/** « Supprimer mon compte » du batch cooker : la pause lui est proposée d'abord. */
export default function SupprimerOuPause() {
  const [pause, setPause] = useState(false)
  const { data: sub } = useChefSubscription()
  return (
    <>
      <DeleteMyAccount espace="chef" onPause={sub?.canPause ? () => setPause(true) : undefined} />
      {sub && <PauseDialog sub={sub} open={pause} onClose={() => setPause(false)} />}
    </>
  )
}
