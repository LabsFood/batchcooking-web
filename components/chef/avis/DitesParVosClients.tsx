'use client'

import { Card } from '@/components/chef/ChefPage'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useChefFeedback, type FeedbackPoint } from '@/lib/api/chef-assistant'
import { nomDuMois } from '@/lib/chef/mois'

const RUBRIQUES = [
  ['loved', 'Ils adorent'],
  ['improve', 'À améliorer'],
  ['asked', 'On vous demande'],
] as const

/** « Le dal, souvent redemandé (3 clients), la cuisine laissée propre. » */
const direPoints = (points: FeedbackPoint[]) =>
  points
    .map(({ label, clients }, i) => {
      const mots = i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)
      return clients > 1 ? `${mots} (${clients} clients)` : mots
    })
    .join(' ; ')

/**
 * Les avis publiés du mois, et les messages des clients qui l'ont accepté, en quelques
 * lignes. Sans nom : c'est un résumé de sa cuisine, pas un fichier de ses clients.
 */
export function DitesParVosClients() {
  const { data, isPending } = useChefFeedback()

  if (isPending) {
    return (
      <Card title="Ce que disent vos clients">
        <SkeletonGroup label="Artemis lit vos avis" className="space-y-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-5 w-full max-w-md" />
          <Skeleton className="h-5 w-full max-w-sm" />
        </SkeletonGroup>
      </Card>
    )
  }
  if (!data || data.status === 'unavailable') return null
  const resume = data.feedback
  const rubriques = resume
    ? RUBRIQUES.map(([cle, titre]) => ({ titre, points: resume.points[cle] })).filter(
        (r) => r.points.length > 0,
      )
    : []

  if (!resume || rubriques.length === 0) {
    return (
      <Card title="Ce que disent vos clients">
        <p className="-mt-2 text-sm leading-relaxed text-ink-mid">
          Artemis résumera ici ce que vos clients aiment et demandent, dès qu’au moins deux d’entre
          eux se seront exprimés.
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <h2 className="flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        Ce que disent vos clients
        <InfoPopover label="D’où vient ce résumé ?">
          De vos avis publiés ce mois-là, et des messages des clients qui ont accepté qu’Artemis les
          lise. Aucun nom n’y figure, et aucune allergie.
        </InfoPopover>
      </h2>
      <p className="cap-first mt-0.5 text-[13px] tabular-nums text-ink-mid">
        {nomDuMois(resume.month.slice(0, 7))} · {resume.reviews} avis
        {resume.messages && ' et vos messages'}
      </p>
      <PrepareParArtemis className="mt-3" />
      <dl className="mt-1 divide-y divide-[var(--line)]">
        {rubriques.map(({ titre, points }) => (
          <div key={titre} className="py-3 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-sm font-semibold text-navy">{titre}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-ink-mid sm:mt-0">
              {direPoints(points)}.
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-[var(--line)] pt-3 text-[13px] text-ink-mid">
        Un résumé de votre cuisine, sans nom de client.
      </p>
    </Card>
  )
}
