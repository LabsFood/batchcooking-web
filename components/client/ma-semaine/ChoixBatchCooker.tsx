'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronRight, Loader2 } from 'lucide-react'
import { Avatar } from '@/components/menu/Avatar'
import { Prix } from '@/components/shared/Prix'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import { useStartPlan, type MealPlan } from '@/lib/api/meal-plan'
import { useMeProfile } from '@/lib/api/me-profile'
import { apiMessage } from '@/lib/api/messages'
import {
  useChefPublic,
  useChefsCovering,
  useWeekMenus,
  type PublicServiceOffer,
  type WeekCard,
} from '@/lib/api/menus'
import {
  offerEuros,
  offerFormulaAfterTaxCents,
  offerSummary,
} from '@/lib/api/service-offers'
import type { ClientProfile } from '@/lib/api/types'
import { de, prenomDe } from '@/lib/client/menu-semaine'
import { MenuErreur } from './Etats'
import { Panneau } from './Panneau'

const PAR_PAGE = 5

/**
 * D'abord le batch cooker, ensuite sa formule : le menu se remplit avec ses plats.
 * Le prix affiché est celui qu'il a fixé.
 */
export function ChoixBatchCooker({
  plan,
  semaine,
  open,
  onClose,
}: {
  /** Le menu en cours ; `null` quand on commence. */
  plan: MealPlan | null
  /** Le lundi demandé ; omis, la semaine en cours. */
  semaine?: string
  open: boolean
  onClose: () => void
}) {
  const [chef, setChef] = useState<{ id: string; nom: string } | null>(
    plan ? { id: plan.chef.id, nom: plan.chef.displayName } : null,
  )
  const fermer = () => {
    setChef(plan ? { id: plan.chef.id, nom: plan.chef.displayName } : null)
    onClose()
  }
  return (
    <Panneau
      open={open}
      onClose={fermer}
      title={chef ? `Les formules ${de(prenomDe(chef.nom))}` : 'Choisir un batch cooker'}
      description={
        chef
          ? 'La formule fixe le nombre de plats et le prix. Votre menu se remplit avec ses plats.'
          : 'Ceux qui cuisinent près de chez vous cette semaine-là.'
      }
      footer={
        chef ? (
          <button type="button" className="btn btn-outline w-full" onClick={() => setChef(null)}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Un autre batch cooker
          </button>
        ) : undefined
      }
    >
      {chef ? (
        <Formules chefId={chef.id} plan={plan} onFait={fermer} />
      ) : (
        <BatchCookers
          semaine={semaine}
          onChoisir={(carte) => setChef({ id: carte.chef.id, nom: carte.chef.displayName })}
        />
      )}
    </Panneau>
  )
}

function BatchCookers({
  semaine,
  onChoisir,
}: {
  semaine?: string
  onChoisir: (carte: WeekCard) => void
}) {
  const semaineMenus = useWeekMenus({ week: semaine, limit: 50 })
  const profil = useMeProfile()
  const fiche =
    profil.data?.profileType === 'client' ? (profil.data.profile as ClientProfile | null) : null
  // Avec une adresse connue, seulement ceux qui s'y déplacent.
  const autour = useChefsCovering(fiche?.addressPostalCode ?? '', fiche?.addressCity ?? '')
  const [page, setPage] = useState(0)

  if (semaineMenus.isPending || autour.isLoading) {
    return (
      <SkeletonGroup className="space-y-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </SkeletonGroup>
    )
  }
  if (semaineMenus.isLoadingError) {
    return (
      <div className="py-6 text-center">
        <p className="text-sm text-ink-mid">
          {apiMessage(semaineMenus.error, 'La liste des batch cookers n’arrive pas.')}
        </p>
        <button
          type="button"
          className="btn btn-outline mt-4"
          onClick={() => semaineMenus.refetch()}
        >
          Réessayer
        </button>
      </div>
    )
  }
  const proches = autour.data ? new Set(autour.data.data.map((c) => c.id)) : null
  const cartes = semaineMenus.data.data.filter((c) => !proches || proches.has(c.chef.id))
  if (cartes.length === 0) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm leading-relaxed text-ink-mid">
          Personne n’est libre près de chez vous cette semaine-là. Décrivez ce que vous voulez : un
          batch cooker vous répond avec un prix.
        </p>
        <Link href="/espace-client/personnalisation" className="btn btn-navy mt-4">
          Faire une demande sur mesure
        </Link>
      </div>
    )
  }
  const debut = page * PAR_PAGE
  return (
    <>
      <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line-strong)]">
        {cartes.slice(debut, debut + PAR_PAGE).map((carte) => (
          <li key={carte.chef.id}>
            <button
              type="button"
              onClick={() => onChoisir(carte)}
              className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-cream-soft"
            >
              <Avatar card={carte} className="h-10 w-10 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-navy">
                  {carte.chef.displayName}
                </span>
                <span className="block text-[13px] text-ink-soft">
                  {[
                    carte.chef.city,
                    carte.sessionFromCents != null
                      ? `à partir de ${offerEuros(carte.sessionFromCents)} TTC`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {cartes.length > PAR_PAGE && (
        <button
          type="button"
          className="btn btn-outline mt-3 w-full"
          onClick={() => setPage(debut + PAR_PAGE >= cartes.length ? 0 : page + 1)}
        >
          {debut + PAR_PAGE >= cartes.length ? 'Revenir aux premiers' : 'Voir d’autres batch cookers'}
        </button>
      )}
    </>
  )
}

function Formules({
  chefId,
  plan,
  onFait,
}: {
  chefId: string
  plan: MealPlan | null
  onFait: () => void
}) {
  const fiche = useChefPublic(chefId)
  const commencer = useStartPlan()
  const toast = useToast()
  const [choisie, setChoisie] = useState<string | null>(null)

  const prendre = (offre: PublicServiceOffer) => {
    if (plan && offre.id === plan.offer.id) return onFait()
    setChoisie(offre.id)
    // Même batch cooker, autre formule : ses plats déjà choisis restent, dans l'ordre.
    const gardes =
      plan?.chef.id === chefId
        ? plan.items
            .filter((item) => !item.problem)
            .slice(0, offre.mealsIncluded ?? undefined)
            .map((item) => item.dish.id)
        : []
    commencer.mutate(
      { serviceOfferId: offre.id, ...(gardes.length ? { mealIds: gardes } : {}) },
      {
        onSuccess: onFait,
        onError: (e) =>
          toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
      },
    )
  }

  if (fiche.isPending) {
    return (
      <SkeletonGroup className="space-y-2">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </SkeletonGroup>
    )
  }
  if (fiche.isLoadingError) return <MenuErreur error={fiche.error} onRetry={() => fiche.refetch()} />
  const offres = fiche.data?.serviceOffers ?? []
  if (offres.length === 0) {
    return (
      <p className="py-6 text-center text-sm leading-relaxed text-ink-mid">
        Ce batch cooker n’a pas de formule réservable en ce moment. Choisissez-en un autre.
      </p>
    )
  }
  return (
    <ul className="space-y-2">
      {offres.map((offre) => {
        const actuelle = offre.id === plan?.offer.id
        return (
          <li key={offre.id}>
            <button
              type="button"
              disabled={commencer.isPending}
              onClick={() => prendre(offre)}
              aria-current={actuelle || undefined}
              className={`flex w-full flex-col gap-2 rounded-xl border bg-paper px-4 py-3 text-left transition-colors disabled:opacity-55 sm:flex-row sm:items-start sm:justify-between sm:gap-4 ${
                actuelle
                  ? 'border-amber shadow-[inset_0_0_0_1px_var(--amber)]'
                  : 'border-[var(--line-strong)] hover:border-[rgba(31,42,55,0.32)]'
              }`}
            >
              <span className="min-w-0">
                <span className="block font-display text-base font-bold leading-snug text-navy">
                  {offre.name}
                </span>
                <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">
                  {offerSummary(offre)}
                </span>
                {actuelle && (
                  <span className="mt-1 block text-[13px] font-semibold text-amber-ink">
                    Votre formule
                  </span>
                )}
              </span>
              {commencer.isPending && choisie === offre.id ? (
                <Loader2 className="mt-1 h-5 w-5 shrink-0 animate-spin text-navy" aria-hidden />
              ) : (
                <Prix
                  apresCredit={offerEuros(offerFormulaAfterTaxCents(offre))}
                  total={offerEuros(offre.priceCents)}
                  taille="sm"
                  className="shrink-0"
                />
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
