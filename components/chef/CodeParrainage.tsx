'use client'

import { Card } from '@/components/chef/ChefPage'
import { CodeAPartager } from '@/components/shared/CodeAPartager'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { pourcent, useChefCodes } from '@/lib/api/codes'

/** « Mon code de parrainage », sous le lien de la vitrine (maquette validée le 23/12). */
export function CodeParrainage() {
  const codes = useChefCodes()
  // Un complément de la page : sans réponse, la carte ne paraît pas.
  if (codes.isLoadingError) return null
  const c = codes.data

  return (
    <Card title="Mon code de parrainage">
      {!c ? (
        <SkeletonGroup>
          <Skeleton className="h-40 rounded-xl" />
        </SkeletonGroup>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-mid">
            Partagez-le avec un client ou un autre batch cooker. Vous gagnez à chaque fois{' '}
            {pourcent(c.sponsorBps)} de réduction sur la commission d’une prestation.
          </p>
          <CodeAPartager
            code={c.code}
            texte={`Avec mon code ${c.code}, vous avez ${pourcent(c.clientRefereeBps)} de réduction sur votre première session de batch cooking à domicile : https://www.labsfood.fr/menu`}
          />
          <dl className="mt-4 divide-y divide-[var(--line)] border-y border-[var(--line)] text-[13px]">
            {[
              [
                'Un nouveau client',
                `${pourcent(c.clientRefereeBps)} sur sa première session. Votre net ne change pas.`,
              ],
              [
                'Un nouveau batch cooker',
                `${pourcent(c.chefRefereeBps)} sur la commission de sa première prestation.`,
              ],
            ].map(([qui, quoi]) => (
              <div key={qui} className="flex flex-col gap-x-4 gap-y-0.5 py-3 sm:flex-row">
                <dt className="shrink-0 font-semibold text-navy sm:w-44">{qui}</dt>
                <dd className="text-ink-mid">{quoi}</dd>
              </div>
            ))}
          </dl>
          <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            {(
              [
                [c.people, c.people > 1 ? 'personnes parrainées' : 'personne parrainée'],
                [c.rewards, c.rewards > 1 ? 'réductions gagnées' : 'réduction gagnée'],
                [c.leftThisMonth, 'encore à utiliser ce mois\u2011ci'],
              ] as const
            ).map(([n, quoi]) => (
              <div key={quoi} className="flex flex-col-reverse justify-end rounded-xl bg-cream-soft px-3 py-3 sm:px-4">
                <dt className="text-xs text-ink-mid">{quoi}</dt>
                <dd className="font-display text-2xl font-bold tabular-nums text-navy">{n}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Card>
  )
}
