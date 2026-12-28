'use client'

import { Card } from '@/components/chef/ChefPage'
import { Decomposition } from '@/components/chef/argent/Decomposition'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { eurosDits, eurosExacts } from '@/lib/chef/argent'
import { nomDuMois } from '@/lib/chef/mois'
import { jourMois } from '@/lib/client/jours'
import { useMois } from './useMois'

/**
 * « Votre mois expliqué » : du prix payé par les clients au net encaissé, en trois
 * lignes. Calculé sur les paiements reçus, comme le tableau des versements dessous.
 */
export function MoisExplique() {
  const { chargement, erreur, explique, enRoute } = useMois()

  if (chargement) {
    return (
      <Card title="Votre mois expliqué">
        <SkeletonGroup className="space-y-2">
          <Skeleton className="h-6 w-72 max-w-full" />
          <Skeleton className="h-4 w-52" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-5 w-56" />
        </SkeletonGroup>
      </Card>
    )
  }
  // Le tableau des versements, plus bas, dit déjà pourquoi rien ne se lit.
  if (erreur) return null

  return (
    <Card title="Votre mois expliqué">
      {explique ? (
        <>
          <p className="cap-first -mt-3 text-[13px] text-ink-mid">
            {nomDuMois(explique.mois)} · {explique.prestations} prestation
            {explique.prestations > 1 ? 's' : ''}
          </p>
          <PrepareParArtemis className="mt-3" />
          <p className="mt-3 text-[15px] leading-relaxed text-navy">
            Vos clients ont payé{' '}
            <strong className="font-bold tabular-nums">
              {eurosDits(explique.prix.ttcCents)} TTC
            </strong>{' '}
            pour {explique.prestations} prestation{explique.prestations > 1 ? 's' : ''}.
          </p>
          <Decomposition
            className="mt-2"
            prix={explique.prix}
            net="Net encaissé"
            frais={
              explique.fraisCesuCents > 0 && (
                <p>Frais CESU −{eurosExacts(explique.fraisCesuCents)}</p>
              )
            }
          />
        </>
      ) : (
        <p className="text-sm leading-relaxed text-ink-mid">
          Aucun paiement reçu ce mois-ci. Le détail s’affichera dès qu’un client aura réglé une
          prestation.
        </p>
      )}
      {enRoute && (
        <p className="mt-3 border-t border-[var(--line)] pt-3 text-sm tabular-nums text-navy">
          {enRoute.enRetard ? (
            <>
              <strong className="font-semibold">{eurosDits(enRoute.netCents)}</strong> doivent vous
              être versés, dont une partie en retard : la date de chaque versement est plus bas.
            </>
          ) : (
            <>
              <strong className="font-semibold">{eurosDits(enRoute.netCents)}</strong> arrivent sur
              votre compte{enRoute.dici ? ` d’ici le ${jourMois(enRoute.dici)}` : ''}.
            </>
          )}
        </p>
      )}
    </Card>
  )
}
