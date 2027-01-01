'use client'

import { Suspense, useCallback, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import ApprovalGate from '@/components/chef/ApprovalGate'
import ProposerPrestation from '@/components/chef/ProposerPrestation'
import Composeur from '@/components/chef/offres/Composeur'
import { ConfirmedItem, RequestItem, WaitingItem } from '@/components/chef/offres/Demandes'
import Suivi from '@/components/chef/offres/Suivi'
import { ChampRecherche } from '@/components/sessions/ChampRecherche'
import { ResumeFiltres } from '@/components/sessions/BarreSessions'
import { correspond, useFiltresListe } from '@/lib/sessions/liste'
import { track } from '@/lib/analytics'
import { ApiError } from '@/lib/api/client'
import { useChefQuotes, type Quote } from '@/lib/api/quotes'

/** Ce que la recherche lit d'une demande : ce que la ligne affiche, références comprises. */
const textesCherches = (q: Quote) => [
  q.title,
  q.client?.name,
  q.reference,
  q.booking?.reference,
  q.address.city,
  q.address.postalCode,
]

export default function ChefOffersPage() {
  // `useSearchParams` (la recherche vit dans `?q=`) demande une frontière Suspense.
  return (
    <Suspense fallback={null}>
      <Offres />
    </Suspense>
  )
}

/** `?demande=ID` ouvre l'offre à préparer : on y arrive aussi d'une tâche de l'accueil. */
function Offres() {
  const router = useRouter()
  const demande = useSearchParams().get('demande')
  const aller = (id: string | null) => {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('demande', id)
    else url.searchParams.delete('demande')
    router.push(`${url.pathname}${url.search}`)
  }
  if (demande) return <Composeur key={demande} quoteId={demande} onBack={() => aller(null)} />
  return <OffresSurMesure composer={aller} />
}

function OffresSurMesure({ composer }: { composer: (quoteId: string) => void }) {
  const quotes = useChefQuotes()
  const [filtres, changer] = useFiltresListe()
  const recherche = filtres.recherche
  // Une seule ligne dépliée dans toute la page (refonte du 01/12).
  const [ouverte, setOuverte] = useState<string | null>(null)
  const fermer = useCallback(() => setOuverte(null), [])
  const ligne = (id: string) => ({
    ouvert: ouverte === id,
    basculer: () => setOuverte((o) => (o === id ? null : id)),
    fermer,
  })

  const donnees = quotes.data
  // La recherche porte sur les trois listes et le suivi.
  const all = useMemo(
    () => (donnees ?? []).filter((q) => correspond(textesCherches(q), recherche)),
    [donnees, recherche],
  )
  const actif = recherche.trim() !== ''
  // À répondre : aucune offre en attente, rien de conclu. La plus ancienne d'abord.
  /* `closed` n'apparaît dans aucune des deux listes : la maison a classé la
     demande, il n'y a plus rien à chiffrer ni à attendre. */
  const toAnswer = all
    .filter((q) => ['submitted', 'in_review', 'declined'].includes(q.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const confirmed = all.filter((q) => q.status === 'accepted')
  // Une offre attend le client : on montre ses plats et l'avertissement allergie.
  const waiting = all.filter((q) => q.status === 'quoted' && (q.activeOffer?.dishes?.length ?? 0) > 0)

  return (
    <ChefPage
      title="Offres sur-mesure"
      subtitle="Répondez aux demandes personnalisées avec votre propre prix et vos conditions."
    >
      <div className="space-y-5">
        <ApprovalGate quoi="Vos réponses aux demandes partent" />

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            {(donnees?.length ?? 0) > 0 && (
              <ChampRecherche
                valeur={recherche}
                changer={(r) => changer({ recherche: r })}
                placeholder="Titre, client, référence, ville…"
                ecran="offres"
                className="w-full sm:w-80"
              />
            )}
            <div className="ml-auto">
              <ProposerPrestation />
            </div>
          </div>
          {actif && (
            <ResumeFiltres
              n={toAnswer.length + waiting.length + confirmed.length}
              mot="demande"
              actif
              effacer={() => changer({ recherche: '' })}
            />
          )}
        </div>

        <Card title={`À traiter (${toAnswer.length})`} bandeau>
          {quotes.isPending ? (
            // Des lignes repliées, comme `RequestItem` : titre, infos, action.
            <SkeletonGroup className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-5 w-1/2" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                  <Skeleton className="h-9 w-28 rounded-full" />
                </div>
              ))}
            </SkeletonGroup>
          ) : quotes.isLoadingError ? (
            <div className="py-8 text-center text-sm text-ink-soft">
              {quotes.error instanceof ApiError && quotes.error.status === 403
                ? 'Les demandes sur-mesure s’ouvrent une fois votre dossier validé.'
                : 'Impossible de charger vos demandes.'}{' '}
              <button onClick={() => quotes.refetch()} className="underline font-semibold text-navy">
                Réessayer
              </button>
            </div>
          ) : toAnswer.length === 0 ? (
            <Empty
              text={
                actif
                  ? `Aucune demande à traiter ne correspond à « ${recherche.trim()} ».`
                  : 'Aucune demande personnalisée à traiter pour le moment.'
              }
            />
          ) : (
            <ul className={LISTE}>
              {toAnswer.map((quote) => (
                <RequestItem
                  key={quote.id}
                  quote={quote}
                  {...ligne(quote.id)}
                  recherche={recherche}
                  onCompose={() => {
                    track('offre_composer', { depuis: 'liste' })
                    composer(quote.id)
                  }}
                />
              ))}
            </ul>
          )}
        </Card>

        {waiting.length > 0 && (
          <Card title={`En attente du client (${waiting.length})`} bandeau>
            <ul className={LISTE}>
              {waiting.map((quote) => (
                <WaitingItem key={quote.id} quote={quote} {...ligne(quote.id)} recherche={recherche} />
              ))}
            </ul>
          </Card>
        )}

        {confirmed.length > 0 && (
          <Card title={`Prestations confirmées (${confirmed.length})`} bandeau>
            <ul className={LISTE}>
              {confirmed.map((quote) => (
                <ConfirmedItem key={quote.id} quote={quote} {...ligne(quote.id)} recherche={recherche} />
              ))}
            </ul>
          </Card>
        )}

        <Suivi quotes={all} recherche={recherche} />
      </div>
    </ChefPage>
  )
}

/** Les lignes collent aux bords de la carte : la carte donne le titre, la liste le reste. */
const LISTE = '-mx-5 -mb-5 divide-y divide-[var(--line)] border-t border-[var(--line)] lg:-mx-6 lg:-mb-6'
