'use client'

import { Onglets } from '@/components/shared/Onglets'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Plus, Search, UtensilsCrossed } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import ImportButton from '@/components/chef/recipes/ImportButton'
import { useToast } from '@/components/shared/Toaster'
import { countryLabel } from '@/lib/chef/countries'
import { FILTRES, compterParFiltre, filtrerPlats, type FiltreStatut } from '@/lib/chef/plats-filtre'
import { useVue } from '@/lib/chef/vue'
import {
  publishBlockers,
  useArchiveDishes,
  useUnarchiveDishes,
  usePublishDishes,
  useDeleteDishes,
  useRestoreDish,
  useDishes,
  type BilanSuppression,
  type Dish,
} from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import { BarreSelection, type Bilan, BilanRefus, ToutChoisir } from './BarreSelection'
import { Empty, Failure, TabSkeleton } from './Etats'
import { IdeeEtCarnet } from './IdeeEtCarnet'
import { VUES } from './constantes'
import { DishCard, DishRow } from './DishCards'

export function DishesTab({ query }: { query: ReturnType<typeof useDishes> }) {
  // Retour de recette du 26/11 : retrouver un plat parmi beaucoup.
  const [recherche, choisirRecherche] = useState('')
  const [statut, choisirStatut] = useState<FiltreStatut>('tous')
  const [vue, setVue] = useVue('plats')
  const champRecherche = useRef<HTMLInputElement>(null)
  // Sélection multiple (02/12). Changer de recherche ou de filtre la vide : on ne
  // supprime jamais un plat qu'on ne voit pas.
  const [choix, setChoix] = useState<ReadonlySet<string>>(new Set())
  const [confirmer, setConfirmer] = useState(false)
  const [bilan, setBilan] = useState<Bilan | null>(null)
  const [groupe, setGroupe] = useState<'publier' | 'depublier' | 'archiver' | null>(null)
  const suppression = useDeleteDishes()
  const publication = usePublishDishes()
  const archivage = useArchiveDishes()
  const desarchivage = useUnarchiveDishes()
  const toast = useToast()

  const setRecherche = (v: string) => {
    choisirRecherche(v)
    setChoix(new Set())
  }
  const setStatut = (v: FiltreStatut) => {
    choisirStatut(v)
    setChoix(new Set())
  }

  const nChoisis = choix.size
  // Échap vide la sélection, sauf quand une fenêtre est ouverte (elle se ferme d'abord).
  useEffect(() => {
    if (nChoisis === 0 || confirmer || groupe) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChoix(new Set())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nChoisis, confirmer, groupe])

  if (query.isPending) return <TabSkeleton layout="plats" />
  if (query.isLoadingError) return <Failure onRetry={() => query.refetch()} what="vos plats" />

  const tous = query.data ?? []
  const dishes = tous.filter((d) => d.status !== 'archived')
  const archives = tous.filter((d) => d.status === 'archived')
  const published = dishes.filter((d) => d.status === 'published').length
  const visibles = filtrerPlats(dishes, recherche, statut, countryLabel)
  const filtre = recherche.trim() !== '' || statut !== 'tous'
  const comptes = compterParFiltre(dishes)
  // Seuls les plats encore affichés comptent : un plat supprimé ailleurs sort du choix.
  const choisis = visibles.filter((d) => choix.has(d.id))
  const tousChoisis = visibles.length > 0 && choisis.length === visibles.length
  // « Tout afficher » disparaît avec l'état vide : le curseur revient dans la recherche.
  const toutAfficher = () => {
    setRecherche('')
    setStatut('tous')
    champRecherche.current?.focus()
  }
  const basculer = (id: string) =>
    setChoix((avant) => {
      const apres = new Set(avant)
      if (apres.has(id)) apres.delete(id)
      else apres.add(id)
      return apres
    })
  const toutChoisir = (oui: boolean) =>
    setChoix(oui ? new Set(visibles.map((d) => d.id)) : new Set())

  const supprimer = () => {
    const cibles = choisis
    suppression.mutate(
      cibles.map((d) => d.id),
      {
        onSuccess: (resultat: BilanSuppression) => {
          setConfirmer(false)
          setChoix(new Set())
          const restes = resultat.restes.flatMap(({ id, raison }) => {
            const dish = cibles.find((d) => d.id === id)
            return dish ? [{ ...dish, raison }] : []
          })
          const n = resultat.supprimes.length
          if (restes.length === 0) {
            setBilan(null)
            toast.success(`${n} plat${n > 1 ? 's' : ''} supprimé${n > 1 ? 's' : ''}`)
          } else {
            setBilan({ supprimes: n, restes })
          }
        },
      },
    )
  }
  // Un plat incomplet ne se publie pas, seul ou en groupe : il reste à compléter.
  const aPublier = choisis.filter((d) => d.status !== 'published' && publishBlockers(d).length === 0)
  const aDepublier = choisis.filter((d) => d.status === 'published')
  const incomplets = choisis.filter((d) => d.status !== 'published' && publishBlockers(d).length > 0)
  const ciblesGroupe =
    groupe === 'publier' ? aPublier : groupe === 'depublier' ? aDepublier : choisis
  const enGroupe = publication.isPending || archivage.isPending

  const agirEnGroupe = () => {
    const cibles = ciblesGroupe
    const dire = (
      n: number,
      refuses: { id: string; erreur: unknown }[],
      mot: string,
      annuler?: () => void,
    ) => {
      setGroupe(null)
      setChoix(new Set())
      if (n > 0)
        toast.success(
          `${n} plat${n > 1 ? 's' : ''} ${mot}${n > 1 ? 's' : ''}`,
          undefined,
          annuler && { label: 'Annuler', onClick: annuler },
        )
      if (refuses.length > 0) {
        toast.error(
          `${refuses.length} plat${refuses.length > 1 ? 's' : ''} refusé${refuses.length > 1 ? 's' : ''}`,
          refuses
            .map(({ id, erreur }) => {
              const nom = cibles.find((d) => d.id === id)?.name ?? ''
              return erreur ? `${nom} : ${apiMessage(erreur)}` : nom
            })
            .join(' · '),
        )
      }
    }
    if (groupe === 'archiver') {
      archivage.mutate(
        cibles.map((d) => d.id),
        {
          onSuccess: (faits) =>
            dire(
              faits.length,
              cibles.filter((d) => !faits.includes(d.id)).map((d) => ({ id: d.id, erreur: null })),
              'archivé',
              () =>
                desarchivage.mutate(
                  cibles
                    .filter((d) => faits.includes(d.id))
                    .map((d) => ({ id: d.id, publie: d.status === 'published' })),
                  {
                    onSuccess: () => toast.success('C’est annulé', 'Les plats sont revenus.'),
                    onError: (e) => toast.error('L’annulation a échoué', apiMessage(e)),
                  },
                ),
            ),
        },
      )
      return
    }
    const publish = groupe === 'publier'
    publication.mutate(
      { ids: cibles.map((d) => d.id), publish },
      {
        onSuccess: ({ faits, refus }) =>
          dire(
            faits.length,
            refus,
            publish ? 'publié' : 'dépublié',
            // A24 : une dépublication se défait ; une publication non (rien à craindre).
            publish
              ? undefined
              : () =>
                  publication.mutate(
                    { ids: faits, publish: true },
                    {
                      onSuccess: ({ faits: revenus }) =>
                        toast.success(
                          'C’est annulé',
                          `${revenus.length} plat${revenus.length > 1 ? 's' : ''} de nouveau publié${revenus.length > 1 ? 's' : ''}.`,
                        ),
                      onError: (e) => toast.error('L’annulation a échoué', apiMessage(e)),
                    },
                  ),
          ),
      },
    )
  }

  // Un plat supprimé seul depuis sa ligne ou sa carte, et refusé : même bilan.
  const refuse = (dish: Dish, raison: 'lie' | 'echec') =>
    setBilan({ supprimes: 0, restes: [{ ...dish, raison }] })

  return (
    <section>
      <IdeeEtCarnet peuDePlats={dishes.length < 5} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-mid">
          {dishes.length === 0
            ? 'Aucun plat pour l’instant.'
            : `${dishes.length} plat${dishes.length > 1 ? 's' : ''}, dont ${published} publié${published > 1 ? 's' : ''}`}
          {/* Toujours présente, remplie seulement sous un filtre : un lecteur d'écran
              annonce le nombre trouvé à chaque changement (WCAG 4.1.3). */}
          <span role="status" className="tabular-nums">
            {dishes.length > 0 && filtre
              ? ` · ${visibles.length} plat${visibles.length > 1 ? 's' : ''} trouvé${visibles.length > 1 ? 's' : ''}`
              : ''}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <ImportButton />
          <Link href="/espace-chef/recettes/nouveau" className="btn btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden /> Nouveau plat
          </Link>
        </div>
      </div>

      {dishes.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
              aria-hidden
            />
            <input
              ref={champRecherche}
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un plat…"
              aria-label="Rechercher dans vos plats"
              maxLength={80}
              className="input-base w-full pl-9"
            />
          </div>
          <Onglets
            label="Filtrer vos plats"
            value={statut}
            onChange={setStatut}
            items={FILTRES.map((f) => ({ ...f, count: comptes[f.id] }))}
          />
          <Onglets
            label="Affichage de vos plats"
            value={vue}
            onChange={setVue}
            items={VUES}
            className="sm:ml-auto"
          />
        </div>
      )}

      {bilan && (
        <BilanRefus
          key={bilan.restes.map((d) => d.id).join()}
          bilan={bilan}
          onFermer={() => setBilan(null)}
        />
      )}

      {dishes.length === 0 ? (
        <Empty
          icon={UtensilsCrossed}
          title="Commencez par un plat"
          text="Écrivez-en un : nom, temps de préparation, et c’est enregistré. Vous compléterez la recette quand vous voudrez — rien n’est public avant publication."
          action={
            <Link href="/espace-chef/recettes/nouveau" className="btn btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden /> Nouveau plat
            </Link>
          }
        />
      ) : visibles.length === 0 ? (
        <Empty
          icon={Search}
          title="Aucun plat ne correspond"
          text="Vérifiez l’orthographe ou choisissez un autre filtre."
          action={
            <button type="button" onClick={toutAfficher} className="btn btn-outline text-xs">
              Tout afficher
            </button>
          }
        />
      ) : vue === 'liste' ? (
        <div className="panel mt-4 overflow-hidden">
          <ToutChoisir
            n={visibles.length}
            tous={tousChoisis}
            certains={choisis.length > 0}
            onChange={toutChoisir}
            className="border-b border-[var(--line)] bg-cream-soft px-4 py-2.5"
          />
          <ul className="divide-y divide-[var(--line)]">
            {visibles.map((dish) => (
              <DishRow
                key={dish.id}
                dish={dish}
                choisi={choix.has(dish.id)}
                onChoisir={() => basculer(dish.id)}
                onRefus={refuse}
              />
            ))}
          </ul>
        </div>
      ) : (
        <>
          <ToutChoisir
            n={visibles.length}
            tous={tousChoisis}
            certains={choisis.length > 0}
            onChange={toutChoisir}
            className="mt-4 px-1"
          />
          <ul className="mt-2 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visibles.map((dish) => (
              <DishCard
                key={dish.id}
                dish={dish}
                variantOfName={dishes.find((x) => x.id === dish.variantOfId)?.name ?? null}
                choisi={choix.has(dish.id)}
                onChoisir={() => basculer(dish.id)}
                onRefus={refuse}
              />
            ))}
          </ul>
        </>
      )}

      {choisis.length > 0 && (
        <BarreSelection
          n={choisis.length}
          total={visibles.length}
          onToutChoisir={() => toutChoisir(true)}
          onVider={() => toutChoisir(false)}
          aPublier={aPublier.length}
          aDepublier={aDepublier.length}
          onGroupe={setGroupe}
          onSupprimer={() => setConfirmer(true)}
        />
      )}

      <ConfirmDialog
        open={confirmer}
        onClose={() => setConfirmer(false)}
        onConfirm={supprimer}
        pending={suppression.isPending}
        error={suppression.isError ? apiMessage(suppression.error) : null}
        tone="danger"
        title={`Supprimer ${choisis.length > 1 ? `${choisis.length} plats` : `« ${choisis[0]?.name ?? ''} »`} ?`}
        lead={
          choisis.length > 1
            ? 'Ces plats, leurs recettes et leurs photos disparaissent. C’est définitif.'
            : 'Le plat, sa recette et sa photo disparaissent. C’est définitif.'
        }
        detail="Ceux qui font partie d’une de vos cartes en sortent aussi. Un plat déjà réservé par un client, ou proposé dans une offre sur-mesure, ne peut pas être supprimé : il restera dans vos plats, et vous pourrez l’archiver."
        confirmLabel={
          choisis.length > 1 ? `Supprimer les ${choisis.length} plats` : 'Supprimer le plat'
        }
      >
        <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto rounded-2xl bg-cream-soft px-4 py-3 text-sm text-navy">
          {choisis.map((d) => (
            <li key={d.id} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">{d.name}</span>
              {d.status === 'published' && (
                <span className="shrink-0 text-xs text-ink-soft">Publié : il quitte aussi le site</span>
              )}
            </li>
          ))}
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={groupe !== null}
        onClose={() => setGroupe(null)}
        onConfirm={agirEnGroupe}
        pending={enGroupe}
        error={
          groupe === 'archiver'
            ? archivage.isError
              ? apiMessage(archivage.error)
              : null
            : publication.isError
              ? apiMessage(publication.error)
              : null
        }
        title={`${groupe === 'publier' ? 'Publier' : groupe === 'depublier' ? 'Dépublier' : 'Archiver'} ${
          ciblesGroupe.length > 1 ? `${ciblesGroupe.length} plats` : `« ${ciblesGroupe[0]?.name ?? ''} »`
        } ?`}
        lead={
          groupe === 'publier'
            ? 'Vos clients les verront sur votre carte.'
            : groupe === 'depublier'
              ? 'Vos clients ne les verront plus. Ils restent dans vos plats, en brouillon.'
              : 'Ils quittent le site et rejoignent les archives, en bas de la page. Vous pourrez les restaurer.'
        }
        detail={
          groupe === 'publier' && incomplets.length > 0
            ? `${incomplets.length} plat${incomplets.length > 1 ? 's' : ''} à compléter ${incomplets.length > 1 ? 'ne seront pas publiés' : 'ne sera pas publié'} : ${incomplets.map((d) => d.name).join(', ')}. Les allergènes se confirment fiche par fiche.`
            : undefined
        }
        confirmLabel={groupe === 'publier' ? 'Publier' : groupe === 'depublier' ? 'Dépublier' : 'Archiver'}
      >
        <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto rounded-2xl bg-cream-soft px-4 py-3 text-sm text-navy">
          {ciblesGroupe.map((d) => (
            <li key={d.id} className="truncate">
              {d.name}
            </li>
          ))}
        </ul>
      </ConfirmDialog>

      <Archives archives={archives} />
    </section>
  )
}

/* Les plats archivés (02/12) : tout en bas, discrets, fermés à chaque visite.
   Ni onglet ni compteur dans les filtres ; un seul geste, les restaurer. */
function Archives({ archives }: { archives: Dish[] }) {
  const [ouvert, setOuvert] = useState(false)
  const toast = useToast()
  const restauration = useRestoreDish()
  if (archives.length === 0) return null

  return (
    <div className="mt-12 border-t border-[var(--line)] pt-3">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-controls="plats-archives"
        className="inline-flex min-h-10 items-center gap-1.5 text-[13px] text-ink-soft hover:text-navy"
      >
        Plats archivés ({archives.length})
        <ChevronDown
          className={`h-3.5 w-3.5 ${ouvert ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {ouvert && (
        <div id="plats-archives">
          <p className="mb-2.5 text-[13px] leading-relaxed text-ink-soft">
            Ils ne sont plus proposés et n’apparaissent ni sur le site ni dans les filtres. Ils
            restent pour les prestations et offres qui les ont utilisés.
          </p>
          <ul className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-paper/60">
            {archives.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 px-4 py-1.5">
                <span className="min-w-0 flex-1 truncate text-sm text-ink-mid">{d.name}</span>
                <button
                  type="button"
                  disabled={restauration.isPending}
                  onClick={() =>
                    restauration.mutate(d.id, {
                      onSuccess: () =>
                        toast.success(`« ${d.name} » restauré`, 'Il revient dans vos plats, en brouillon.'),
                      onError: (e) => toast.error('La restauration a échoué', apiMessage(e)),
                    })
                  }
                  className="min-h-10 text-[13px] font-semibold text-ink-mid underline underline-offset-4 hover:text-navy disabled:opacity-55"
                >
                  Restaurer en brouillon
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
