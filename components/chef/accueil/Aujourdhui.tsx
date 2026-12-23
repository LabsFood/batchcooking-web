'use client'

import Link from 'next/link'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Pages, useParCinq } from '@/components/shared/ParCinq'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { cn } from '@/lib/utils'
import type { ChefTask } from '@/lib/api/chef-assistant'
import { jourCourt, jourDeParis } from '@/lib/client/jours'
import { direTache } from './taches'

const compte = (n: number) =>
  n === 0 ? 'rien à faire' : n === 1 ? '1 chose à faire' : `${n} choses à faire`

/**
 * Ce qui attend le batch cooker, le plus pressé d'abord. La liste se lit dans la
 * plateforme : une tâche faite disparaît d'elle-même, rien n'est à cocher.
 */
export function Aujourdhui({
  taches,
  maintenant,
  chargement,
  erreur,
  reessayer,
}: {
  taches: ChefTask[]
  maintenant: Date
  chargement: boolean
  erreur: boolean
  reessayer: () => void
}) {
  const { visibles, ...pages } = useParCinq(taches)

  return (
    <section className="panel overflow-hidden" aria-labelledby="a-faire">
      <div className="panel-head pb-3">
        <h2 id="a-faire" className="panel-title flex items-center gap-1.5">
          Aujourd’hui
          <InfoPopover label="Comment cette liste se met-elle à jour ?">
            Artemis la remplit avec vos prestations, vos messages et vos pièces. Une tâche
            disparaît d’elle-même dès qu’elle est faite.
          </InfoPopover>
        </h2>
        <p className="text-[13px] tabular-nums text-ink-mid">
          {jourCourt(jourDeParis(maintenant))}
          {!chargement && !erreur && ` · ${compte(taches.length)}`}
        </p>
      </div>

      {chargement ? (
        <SkeletonGroup className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-3.5 lg:px-6">
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-5 w-56 max-w-full" />
                <Skeleton className="h-4 w-40" />
              </div>
              <Skeleton className="h-10 w-20 rounded-full" />
            </div>
          ))}
        </SkeletonGroup>
      ) : erreur ? (
        <p role="alert" className="border-t border-[var(--line)] px-5 py-6 text-sm text-ink-mid lg:px-6">
          Vos tâches n’ont pas pu être lues.{' '}
          <button type="button" onClick={reessayer} className="font-semibold text-navy underline">
            Réessayer
          </button>
        </p>
      ) : taches.length === 0 ? (
        <p className="border-t border-[var(--line)] px-5 py-6 text-sm leading-relaxed text-ink-mid lg:px-6">
          Rien ne vous attend. Une demande, un message ou une liste à envoyer s’affichera ici.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {visibles.map((t) => (
              <Tache key={`${t.kind}:${t.targetId}`} tache={t} maintenant={maintenant} />
            ))}
          </ul>
          <div className="border-t border-[var(--line)] py-3 empty:hidden">
            <Pages {...pages} label="tâches" />
          </div>
        </>
      )}
    </section>
  )
}

/** Toute la ligne ouvre l'écran où la tâche se fait. */
function Tache({ tache, maintenant }: { tache: ChefTask; maintenant: Date }) {
  const { titre, detail, action, href } = direTache(tache, maintenant)
  return (
    <li>
      <Link href={href} className="row-link group">
        <span
          aria-hidden
          className="h-5 w-5 shrink-0 self-start rounded-[6px] border-[1.5px] border-[var(--line-strong)] bg-paper"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-snug text-navy">{titre}</span>
          <span
            className={cn(
              'mt-0.5 block text-[13px] leading-snug tabular-nums',
              tache.urgent ? 'text-[var(--bad-ink)]' : 'text-ink-mid',
            )}
          >
            {detail}
          </span>
        </span>
        <span className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-cream-soft px-4 text-[13px] font-semibold text-navy transition-colors group-hover:bg-cream-deep">
          {action}
        </span>
      </Link>
    </li>
  )
}
