'use client'

import PageAbonnement from '@/components/chef/palier/PageAbonnement'
import Resilier from '@/components/chef/palier/Resilier'

export default function ResilierPage() {
  return (
    <PageAbonnement
      title="Résilier"
      subtitle="Vous pouvez arrêter de payer sans perdre votre compte, vos recettes ni vos avis."
      ferme={(sub) =>
        sub.pausedAt
          ? 'Votre activité est en pause : rien n’est prélevé.'
          : !sub.subscription || !sub.canChange
            ? 'Vous n’avez pas d’abonnement à résilier.'
            : sub.scheduled?.tier === 'tier_1'
              ? 'Votre résiliation est déjà programmée.'
              : null
      }
    >
      {(sub) => <Resilier sub={sub} />}
    </PageAbonnement>
  )
}
