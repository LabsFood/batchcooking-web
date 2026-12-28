'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { AllergyDeclaration } from '@/components/client/AllergyDeclaration'
import { useMeProfile } from '@/lib/api/me-profile'
import type { MealPlan } from '@/lib/api/meal-plan'
import type { ClientProfile } from '@/lib/api/types'
import { enumere, prenomDe } from '@/lib/client/menu-semaine'
import { Panneau } from './Panneau'

/** Ce qui guide le choix des plats : les allergies du foyer, puis ses goûts. */
export function Preferences({
  plan,
  open,
  onClose,
}: {
  plan: MealPlan
  open: boolean
  onClose: () => void
}) {
  const profil = useMeProfile()
  const fiche =
    profil.data?.profileType === 'client' ? (profil.data.profile as ClientProfile | null) : null
  const { allergies, uncheckedPreferences } = plan
  const prenom = prenomDe(plan.chef.displayName)
  const ligne = 'flex justify-between gap-4 py-2.5'

  return (
    <Panneau
      open={open}
      onClose={onClose}
      title="Vos préférences"
      description="Votre menu suit les allergies et les goûts de votre profil."
      footer={
        <Link href="/espace-client/profil" className="btn btn-outline w-full">
          Modifier dans Profil et goûts
          <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
        </Link>
      }
    >
      {allergies.declared ? (
        <dl className="divide-y divide-[var(--line)] text-sm">
          <div className={ligne}>
            <dt className="text-ink-mid">Allergies</dt>
            <dd className="text-right font-semibold text-navy">
              {allergies.labels.length ? enumere(allergies.labels) : 'aucune'}
            </dd>
          </div>
          <div className={ligne}>
            <dt className="text-ink-mid">Régimes</dt>
            <dd className="text-right font-semibold text-navy">
              {fiche?.dietaryPreferences.length ? enumere(fiche.dietaryPreferences) : 'aucun'}
            </dd>
          </div>
          <div className={ligne}>
            <dt className="text-ink-mid">Vous n’aimez pas</dt>
            <dd className="text-right font-semibold text-navy">
              {fiche?.dislikes.length ? enumere(fiche.dislikes) : 'rien d’indiqué'}
            </dd>
          </div>
        </dl>
      ) : (
        <>
          <p className="mb-4 text-sm leading-relaxed text-navy">
            Dites-nous d’abord si quelqu’un a une allergie chez vous : sans cette réponse, aucun menu
            ne peut être réservé.
          </p>
          {profil.data && (
            <AllergyDeclaration profile={fiche} consent={profil.data.healthConsent} />
          )}
        </>
      )}
      {(uncheckedPreferences.length > 0 || allergies.toCheckWithChef.length > 0) && (
        <p className="mt-3 rounded-xl bg-[var(--warn-soft)] p-3 text-[13px] leading-relaxed text-navy">
          {enumere([...allergies.toCheckWithChef, ...uncheckedPreferences])} : nous ne pouvons pas le
          vérifier sur les plats. {prenom} le lira sur votre réservation ; dites-le-lui aussi par
          message.
        </p>
      )}
    </Panneau>
  )
}
