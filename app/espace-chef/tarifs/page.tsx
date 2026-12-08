'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import ApprovalGate from '@/components/chef/ApprovalGate'
import { useChefApproved } from '@/lib/chef/approval'
import ChefPage from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { ApiError } from '@/lib/api/client'
import { usePricingRules } from '@/lib/api/bookings'
import {
  offerError,
  useCreateServiceOffer,
  useDeleteServiceOffer,
  useServiceOffers,
  useUpdateServiceOffer,
  type ServiceOffer,
  type ServiceOfferInput,
} from '@/lib/api/service-offers'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { OfferDrawer } from '@/components/chef/tarifs/OfferDrawer'
import { COLONNES, OfferRow } from '@/components/chef/tarifs/OfferRow'
import { Repartition } from '@/components/chef/tarifs/Repartition'

/* ─────────────────────────────────────────────────────────────────────────────
   Mes tarifs — mes offres de service.

   Une offre : un nom, un nombre de plats, un prix pour un nombre de personnes,
   les courses ou non, et la durée qu'elle bloque dans l'agenda. C'est ce que
   le client choisit au moment de réserver.

   - **la durée découpe l'agenda.** Une offre de 4 h ne se pose que là où
     quatre heures sont libres : c'est elle qui fait les créneaux proposés ;
   - **le prix saisi est le prix client.** C'est lui que l'API stocke. Le net
     s'en déduit par la commission, et il s'affiche pendant la saisie pour qu'on
     ne le découvre pas au versement.

   La liste reste en place : « Modifier » ouvre un panneau à droite (MajorD,
   06/12), au lieu d'un formulaire posé sous toutes les offres.
   ───────────────────────────────────────────────────────────────────────────── */

const VIDE: ServiceOfferInput = {
  name: '',
  description: '',
  priceCents: 15000,
  shoppingIncluded: true,
  shoppingFeeCents: 1500,
  mealsIncluded: 3,
  includedPersons: 2,
  extraPersonCents: null,
  includedPortions: null,
  extraPortionCents: null,
  active: true,
}

export default function ChefPricingPage() {
  const toast = useToast()
  const query = useServiceOffers()
  const creer = useCreateServiceOffer()
  const modifier = useUpdateServiceOffer()
  const supprimer = useDeleteServiceOffer()
  const rules = usePricingRules()

  /** `null` : panneau fermé. `''` : une offre neuve. Sinon l'id de l'offre. */
  const [edite, setEdite] = useState<string | null>(null)
  const [brouillon, setBrouillon] = useState<ServiceOfferInput>(VIDE)
  const [aSupprimer, setASupprimer] = useState<ServiceOffer | null>(null)
  const [refusSuppression, setRefusSuppression] = useState<string | null>(null)

  const offres = query.data ?? []
  const enLigne = offres.filter((o) => o.active)
  /* L'API refuse d'écrire tant que le dossier n'est pas approuvé. On le sait
     avant le premier clic, sans attendre le 403 — et la lecture, elle, peut
     très bien répondre. */
  const { approved } = useChefApproved()
  const nonApprouve =
    !approved || (query.error instanceof ApiError && query.error.status === 403)

  const ouvrirNeuve = () => {
    /* La règle de la console en point de départ, visible et modifiable. */
    const regle = rules.data?.supplements
    setBrouillon({
      ...VIDE,
      includedPersons: regle?.includedPersons ?? VIDE.includedPersons,
      extraPersonCents: regle?.extraPersonCents ?? null,
    })
    setEdite('')
  }

  const ouvrirExistante = (o: ServiceOffer) => {
    setBrouillon({
      name: o.name,
      description: o.description ?? '',
      durationMinutes: o.durationMinutes,
      priceCents: o.priceCents,
      shoppingIncluded: o.shoppingIncluded,
      shoppingFeeCents: o.shoppingFeeCents,
      mealsIncluded: o.mealsIncluded,
      // Ce qui s'applique aujourd'hui, la règle de la console comprise : elle se voit enfin.
      includedPersons: o.includedPersons ?? o.supplements?.includedPersons ?? null,
      extraPersonCents: o.extraPersonCents ?? o.supplements?.extraPersonCents ?? null,
      // 1 personne = 1 portion (MajorD, 01/12) : les portions ne se règlent plus ici.
      includedPortions: null,
      extraPortionCents: null,
      active: o.active,
    })
    setEdite(o.id)
  }

  function enregistrer() {
    const corps: ServiceOfferInput = {
      ...brouillon,
      name: brouillon.name.trim(),
      description: brouillon.description?.trim() || null,
      shoppingFeeCents: brouillon.shoppingIncluded ? (brouillon.shoppingFeeCents ?? 0) : 0,
      // 1 personne = 1 portion (MajorD, 01/12) : les anciennes portions sont effacées.
      includedPortions: null,
      extraPortionCents: null,
    }
    if (offerError(corps)) return

    const fini = {
      onSuccess: () => {
        setEdite(null)
        toast.success(
          edite ? 'Offre modifiée' : 'Offre créée',
          corps.active
            ? 'Elle est proposée aux clients dès maintenant.'
            : 'Elle reste hors ligne tant que vous ne l’activez pas.',
        )
      },
      onError: (e: unknown) =>
        toast.error(
          'L’offre n’a pas été enregistrée',
          reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
        ),
    }

    if (edite) modifier.mutate({ id: edite, patch: corps }, fini)
    else creer.mutate(corps, fini)
  }

  const basculer = (o: ServiceOffer) =>
    modifier.mutate(
      { id: o.id, patch: { active: !o.active } },
      {
        onSuccess: () =>
          toast.success(
            o.active ? 'Offre mise hors ligne' : 'Offre en ligne',
            o.active
              ? 'Les clients ne la voient plus. Les réservations en cours ne bougent pas.'
              : 'Elle apparaît de nouveau sur votre vitrine.',
          ),
        onError: () => toast.error('Le changement n’a pas été enregistré'),
      },
    )

  /* Supprimer depuis le panneau : on le ferme d'abord, pour ne jamais empiler
     deux dialogues. */
  const demanderSuppression = () => {
    const o = offres.find((x) => x.id === edite)
    if (!o) return
    setEdite(null)
    setRefusSuppression(null)
    setASupprimer(o)
  }

  const bascule = modifier.isPending ? modifier.variables?.id : undefined

  return (
    <ChefPage
      title="Mes tarifs"
      subtitle="Ce que vous proposez : un prix, pour combien de personnes, et les courses ou non."
    >
      <div className="space-y-5">
        <ApprovalGate quoi="Vos offres s’écrivent" />

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="card-shell overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:flex-nowrap lg:px-6">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-navy">Mes offres</h2>
                {!query.isPending && offres.length > 0 && (
                  <p className="mt-0.5 text-[13px] text-ink-mid">
                    {offres.length} offre{offres.length > 1 ? 's' : ''}, dont {enLigne.length}{' '}
                    proposée{enLigne.length > 1 ? 's' : ''} aux clients. Le client en choisit une
                    au moment de réserver.
                  </p>
                )}
              </div>
              {!nonApprouve && (
                <button type="button" onClick={ouvrirNeuve} className="btn btn-primary shrink-0 text-xs">
                  <Plus className="h-4 w-4" aria-hidden /> Nouvelle offre
                </button>
              )}
            </div>

            {query.isPending ? (
              <SkeletonGroup className="space-y-px border-t border-[rgba(31,42,55,0.07)] px-5 py-5 lg:px-6">
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="mt-4 h-16 rounded-xl" />
              </SkeletonGroup>
            ) : offres.length === 0 ? (
              <div className="border-t border-[rgba(31,42,55,0.07)] px-5 py-10 text-center lg:px-6">
                <p className="text-sm text-ink-mid">
                  {nonApprouve
                    ? 'Aucune offre pour l’instant.'
                    : 'Aucune offre : personne ne peut encore vous réserver.'}
                </p>
                {!nonApprouve && (
                  <button type="button" onClick={ouvrirNeuve} className="btn btn-outline mt-4 text-xs">
                    <Plus className="h-4 w-4" aria-hidden /> Créer ma première offre
                  </button>
                )}
              </div>
            ) : (
              <>
                <div
                  aria-hidden
                  className={`hidden gap-x-6 bg-cream-soft px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-soft lg:grid lg:px-6 ${COLONNES}`}
                >
                  <span>Offre</span>
                  <span className="text-right">Le client paie</span>
                  <span>En ligne</span>
                </div>
                <ul>
                  {offres.map((o) => (
                    <OfferRow
                      key={o.id}
                      offre={o}
                      rules={rules.data}
                      onToggle={() => basculer(o)}
                      onEdit={() => ouvrirExistante(o)}
                      toggling={bascule === o.id}
                    />
                  ))}
                </ul>
                <p className="border-t border-[rgba(31,42,55,0.07)] px-5 py-3.5 text-xs leading-relaxed text-ink-soft lg:px-6">
                  La suppression se fait depuis le panneau d’une offre. Une offre déjà réservée
                  se met hors ligne, elle ne s’efface pas.
                </p>
              </>
            )}
          </section>

          <Repartition
            exemple={enLigne[0] ?? offres[0]}
            rules={rules.data}
            aUneOffreEnLigne={enLigne.length > 0}
          />
        </div>
      </div>

      <OfferDrawer
        open={edite !== null}
        isNew={edite === ''}
        value={brouillon}
        onChange={setBrouillon}
        rules={rules.data}
        pending={creer.isPending || modifier.isPending}
        onClose={() => setEdite(null)}
        onSubmit={enregistrer}
        onDelete={edite ? demanderSuppression : undefined}
      />

      <ConfirmDialog
        open={aSupprimer !== null}
        onClose={() => setASupprimer(null)}
        onConfirm={() =>
          aSupprimer &&
          supprimer.mutate(aSupprimer.id, {
            onSuccess: () => {
              setASupprimer(null)
              toast.success('Offre supprimée')
            },
            onError: (e) => {
              /* Une offre déjà réservée ne s'efface pas : on propose la seule
                 chose qui a le même effet pour les clients. */
              if (e instanceof ApiError && e.status === 409) {
                setRefusSuppression(
                  'Cette offre porte déjà des réservations : elle ne peut pas être effacée. Mettez-la hors ligne — elle disparaît des vitrines, et l’historique reste intact.',
                )
              } else {
                toast.error('L’offre n’a pas été supprimée', apiMessage(e))
              }
            },
          })
        }
        pending={supprimer.isPending}
        tone="danger"
        title={aSupprimer ? `Supprimer « ${aSupprimer.name} » ?` : ''}
        lead="Les clients ne pourront plus la choisir."
        detail={
          refusSuppression ??
          'Si des réservations s’y rattachent, la suppression sera refusée : il faudra la mettre hors ligne à la place.'
        }
        confirmLabel="Supprimer l’offre"
      />
    </ChefPage>
  )
}
