'use client'

import { useState } from 'react'
import ChoixPalier from '@/components/chef/palier/ChoixPalier'
import { ChangementDialog } from '@/components/chef/palier/ChangementDialog'
import PageAbonnement from '@/components/chef/palier/PageAbonnement'
import type { ChangeTarget } from '@/lib/api/chef-subscription'

export default function ChangerDePalierPage() {
  const [cible, setCible] = useState<ChangeTarget | null>(null)
  return (
    <PageAbonnement
      title="Changer de palier"
      subtitle="Choisissez votre commission et votre abonnement."
      ferme={(sub) =>
        sub.canChange
          ? null
          : sub.pausedAt
            ? 'Votre activité est en pause : reprenez-la pour changer de palier.'
            : 'Les paliers ne sont pas ouverts au choix pour le moment.'
      }
    >
      {(sub) => (
        <>
          <ChoixPalier sub={sub} onChoisir={setCible} />
          <ChangementDialog sub={sub} cible={cible} onClose={() => setCible(null)} />
        </>
      )}
    </PageAbonnement>
  )
}
