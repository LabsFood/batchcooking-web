'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'
import { erreurSupplements, type OfferSupplements } from '@/lib/offres/supplements'

/* ─────────────────────────────────────────────────────────────────────────────
   Les offres de service d'un batch cooker — arrivées le 17/10.

   C'est la pièce qui manquait à tout le tunnel public : **la durée d'une offre
   fait le créneau, et son prix fait le montant.** Sans offre, un client ne
   peut rien réserver, et l'écran des tarifs n'avait rien où écrire — il
   simulait.

   Trois choses à savoir :

   - `priceCents` est le **prix client**, pas le net du batch cooker. Le net
     s'en déduit par la commission (`GET /pricing-rules`), et c'est l'API qui
     fait foi à la réservation ;
   - le **frais de courses** ne vit que si `shoppingIncluded` ; le remettre à
     `false` remet le frais à zéro ;
   - une offre déjà réservée ne se supprime pas (`409 OFFER_IN_USE`) : on la
     désactive, et elle disparaît des vitrines sans effacer l'histoire.

   L'offre interne « Prestation sur-mesure », qui porte les devis acceptés,
   n'apparaît jamais dans cette liste et son nom est réservé.
   ───────────────────────────────────────────────────────────────────────────── */

export interface ServiceOffer {
  id: string
  name: string
  description: string | null
  /**
   * 30 à 720 : le créneau bloqué dans l'agenda. Le client ne la lit pas sur
   * la carte de la formule. Sans durée saisie, l'API en met 240.
   */
  durationMinutes: number
  /** Prix client, en centimes. */
  priceCents: number
  currency: string
  shoppingIncluded: boolean
  /** Centimes. `0` quand les courses sont offertes. */
  shoppingFeeCents: number
  /**
   * Le nombre de plats de la formule, fixe (« Douceur : 3 repas ») : le client
   * en choisit exactement autant. `null` sur les offres d'avant le 19/11.
   */
  mealsIncluded: number | null
  /**
   * Ce que le batch cooker a réglé (29/11) : personnes et portions par plat
   * comprises, prix d'une de plus. `null` : la règle de la console pour les
   * personnes, des portions libres.
   */
  includedPersons?: number | null
  extraPersonCents?: number | null
  includedPortions?: number | null
  extraPortionCents?: number | null
  /** Ce qui s'applique vraiment, réglé ici ou dans la console. */
  supplements?: OfferSupplements
  /** Désactivée : invisible pour les clients, conservée pour l'historique. */
  active: boolean
}

export interface ServiceOfferInput {
  name: string
  description?: string | null
  /** Facultative : omise, l'API bloque `DEFAULT_OFFER_MINUTES`. */
  durationMinutes?: number
  priceCents: number
  shoppingIncluded?: boolean
  shoppingFeeCents?: number
  mealsIncluded?: number | null
  includedPersons?: number | null
  extraPersonCents?: number | null
  includedPortions?: number | null
  extraPortionCents?: number | null
  active?: boolean
}

/** Les bornes de l'API, répétées pour le dire avant l'envoi. */
export const OFFER_LIMITS = {
  durationMin: 30,
  durationMax: 720,
  priceMin: 1,
  priceMax: 1_000_000,
  shoppingFeeMax: 100_000,
  mealsMin: 1,
  mealsMax: 20,
} as const

/** « 1 plat », « 3 plats ». */
export const platsLabel = (n: number) => `${n} plat${n > 1 ? 's' : ''}`

/** Le créneau que l'API bloque quand le chef ne donne pas de durée. */
export const DEFAULT_OFFER_MINUTES = 240

/** Le nom que l'API se réserve pour ses propres offres. */
export const RESERVED_OFFER_NAME = 'Prestation sur-mesure'

/**
 * Ce qui ferait échouer l'enregistrement, dit avant de l'envoyer. `null` quand
 * l'offre est acceptable — l'API revérifie, elle reste la dernière à décider.
 */
export function offerError(o: ServiceOfferInput): string | null {
  if (!o.name.trim()) return 'Donnez un nom à cette offre : c’est ce que le client lit.'
  if (o.name.trim().toLowerCase() === RESERVED_OFFER_NAME.toLowerCase()) {
    return `« ${RESERVED_OFFER_NAME} » est réservé aux devis : choisissez un autre nom.`
  }
  if (
    o.durationMinutes != null &&
    (o.durationMinutes < OFFER_LIMITS.durationMin || o.durationMinutes > OFFER_LIMITS.durationMax)
  ) {
    return 'La durée va de 30 minutes à 12 heures.'
  }
  if (o.priceCents < OFFER_LIMITS.priceMin || o.priceCents > OFFER_LIMITS.priceMax) {
    return 'Le prix va de 0,01 € à 10 000 €.'
  }
  if (!o.shoppingIncluded && (o.shoppingFeeCents ?? 0) > 0) {
    return 'Un forfait courses ne se facture que si vous proposez de faire les courses.'
  }
  if ((o.shoppingFeeCents ?? 0) > OFFER_LIMITS.shoppingFeeMax) {
    return 'Le forfait courses ne dépasse pas 1 000 €.'
  }
  const plats = o.mealsIncluded
  if (
    plats == null ||
    !Number.isInteger(plats) ||
    plats < OFFER_LIMITS.mealsMin ||
    plats > OFFER_LIMITS.mealsMax
  ) {
    return 'Dites combien de plats comprend la formule : de 1 à 20.'
  }
  return erreurSupplements(o)
}

const KEY = 'service-offers'

/** `GET /me/chef/service-offers` — actives d'abord, puis de la moins chère à la plus chère. */
export function useServiceOffers() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, KEY],
    queryFn: async () => {
      const res = await apiFetch<unknown>('/me/chef/service-offers')
      return Array.isArray(res) ? (res as ServiceOffer[]) : []
    },
  })
}

function useOfferMutation<V>(
  run: (apiFetch: ReturnType<typeof useApiFetch>, v: V) => Promise<unknown>,
) {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: (v: V) => run(apiFetch, v),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...meKey, KEY] }),
  })
}

/** `POST /me/chef/service-offers` — `403 CHEF_NOT_VERIFIED` tant que le dossier n'est pas approuvé. */
export function useCreateServiceOffer() {
  return useOfferMutation<ServiceOfferInput>((apiFetch, body) =>
    apiFetch<ServiceOffer>('/me/chef/service-offers', { method: 'POST', body }),
  )
}

/** `PATCH /me/chef/service-offers/{id}` — tout est optionnel, y compris `active`. */
export function useUpdateServiceOffer() {
  return useOfferMutation<{ id: string; patch: Partial<ServiceOfferInput> }>(
    (apiFetch, { id, patch }) =>
      apiFetch<ServiceOffer>(`/me/chef/service-offers/${id}`, { method: 'PATCH', body: patch }),
  )
}

/**
 * `DELETE /me/chef/service-offers/{id}`.
 *
 * `409 OFFER_IN_USE` quand une réservation s'y rattache : l'écran propose
 * alors de la désactiver, ce qui a le même effet pour les clients.
 */
export function useDeleteServiceOffer() {
  return useOfferMutation<string>((apiFetch, id) =>
    apiFetch<unknown>(`/me/chef/service-offers/${id}`, { method: 'DELETE' }),
  )
}

/** « 3 h 30 » — une durée, pas une heure de la journée. */
export const offerDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${String(m).padStart(2, '0')}`
}

export const offerEuros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

/**
 * Une formule en une ligne, comme le client la lit : les plats, puis les
 * courses. « 3 plats · courses en option + 15,00 € » : le forfait n'est pas
 * dans le prix de la formule (02/12). La durée n'y est pas : elle
 * ne sert qu'à bloquer le créneau.
 */
export const offerSummary = (o: {
  mealsIncluded?: number | null
  shoppingIncluded: boolean
  shoppingFeeCents: number
}) =>
  [
    o.mealsIncluded ? platsLabel(o.mealsIncluded) : null,
    o.shoppingIncluded
      ? o.shoppingFeeCents > 0
        ? `courses en option + ${offerEuros(o.shoppingFeeCents)}`
        : 'courses offertes'
      : 'courses à votre charge',
  ]
    .filter(Boolean)
    .join(' · ')

/**
 * Le crédit d'impôt « services à la personne » : 50 %, fixé par la loi. Ne sert
 * que tant que l'API ne rend pas elle-même le reste à charge d'une offre
 * (`afterTaxCreditCents`, depuis le 21/11) : `GET /pricing-rules` demande d'être
 * connecté, et le prix après crédit doit se lire connecté ou pas.
 */
const TAX_CREDIT_BPS = 5000

/*
 * La formule seule, d'abord (MajorD, 02/12).
 *
 * Le forfait courses est une option : le client peut faire ses courses lui-même
 * et ne pas le payer. Le prix en gros d'une formule est donc celui de la
 * formule seule, et les courses ont leur propre ligne (`offerCoursesLabel`).
 * Le total d'une réservation, lui, ne change pas : le forfait s'y ajoute quand
 * le batch cooker fait les courses (`useOfferPrice`).
 */

/** Le reste à charge de la formule seule, sans le forfait courses. */
export const offerFormulaAfterTaxCents = (o: {
  priceCents: number
  formulaAfterTaxCreditCents?: number
}) =>
  o.formulaAfterTaxCreditCents ?? Math.round((o.priceCents * (10000 - TAX_CREDIT_BPS)) / 10000)

/** Le forfait courses après crédit d'impôt : le batch cooker les fait, c'est du service. */
export const offerShoppingFeeAfterTaxCents = (o: {
  shoppingIncluded: boolean
  shoppingFeeCents: number
  shoppingFeeAfterTaxCreditCents?: number
}) =>
  o.shoppingIncluded
    ? (o.shoppingFeeAfterTaxCreditCents ??
      Math.round((o.shoppingFeeCents * (10000 - TAX_CREDIT_BPS)) / 10000))
    : 0

/**
 * `shoppingByClient` au départ : une option payante n'est jamais cochée d'avance
 * (cahier du 23/12). Offertes, elles restent confiées au batch cooker : rien ne s'ajoute.
 */
export const coursesParDefaut = (o: { shoppingIncluded: boolean; shoppingFeeCents: number }): boolean =>
  !o.shoppingIncluded || o.shoppingFeeCents > 0

/**
 * Les courses d'une formule, sur une ligne à part : offertes, en option avec
 * leur montant, ou à la charge du client. `titre` en gras, `detail` ensuite.
 */
export const offerCoursesLabel = (
  o: {
    shoppingIncluded: boolean
    shoppingFeeCents: number
    shoppingFeeAfterTaxCreditCents?: number
  },
  prenom: string,
): { titre: string; detail: string } => {
  if (!o.shoppingIncluded) {
    return {
      titre: 'Courses à votre charge',
      detail: 'les ingrédients sont chez vous le jour de la session.',
    }
  }
  if (o.shoppingFeeCents <= 0) {
    return {
      titre: 'Courses offertes',
      detail: `${prenom} les fait sans supplément si vous le souhaitez.`,
    }
  }
  return {
    titre: 'Courses en option',
    detail: `+ ${offerEuros(o.shoppingFeeCents)} si ${prenom} les fait (${offerEuros(
      offerShoppingFeeAfterTaxCents(o),
    )} après crédit d’impôt). Vous pouvez aussi les faire vous-même.`,
  }
}

/* ── Le prix exact, avant de réserver ──────────────────────────────────────── */

/**
 * Ce que coûte une réservation de cette offre — `GET /service-offers/{id}/price`.
 *
 * Arrivé le 18/10, et il règle une question qui traînait : les suppléments.
 * Le 17/10 l'API n'en appliquait aucun, et le front avait cessé d'en inventer ;
 * depuis, ils existent **côté serveur** — un montant par personne au-delà de
 * celles qui sont comprises, un autre par plat supplémentaire — et la console
 * les règle (`/admin/settings/booking-supplements`).
 *
 * D'où la règle, désormais sans exception : **le front n'additionne rien**. Il
 * demande, il affiche. `rules` dit au passage pourquoi le total est ce qu'il
 * est, ce qui permet de l'expliquer au client plutôt que de le lui asséner.
 */
export interface OfferPrice {
  serviceOfferId: string
  /** L'offre seule. */
  priceCents: number
  extraMealsCents: number
  extraPersonsCents: number
  /** Les portions au-delà de `coveredPortions`, tous les plats ensemble (29/11). */
  extraPortionsCents?: number
  /**
   * Portions de chaque plat sans supplément, pour ces personnes : une personne payée
   * en plus apporte les siennes. `null` : portions libres.
   */
  coveredPortions?: number | null
  /** `0` si le client fait les courses, ou si l'offre ne les comprend pas. */
  shoppingFeeCents: number
  /** Ce que le client paie, tout compris. */
  amountTtc: number
  amountAfterTax: number
  currency: string
  /** Les règles appliquées, pour les dire à l'écran. */
  rules: {
    includedPersons: number
    extraPersonCents: number
    extraMealCents: number
    includedPortions?: number | null
    extraPortionCents?: number
  }
}

export function useOfferPrice(
  offerId: string | undefined,
  opts: {
    persons?: number
    extraMeals?: number
    shoppingByClient?: boolean
    /** Portions de chaque plat ; sans elles, celles que l'offre couvre. */
    portions?: number
    /** Plats choisis : les portions en plus se paient sur chacun. */
    meals?: number
  } = {},
) {
  const apiFetch = useApiFetch()
  const { persons, extraMeals, shoppingByClient, portions, meals } = opts

  const p = new URLSearchParams()
  if (persons != null) p.set('persons', String(persons))
  if (extraMeals != null) p.set('extraMeals', String(extraMeals))
  if (shoppingByClient != null) p.set('shoppingByClient', String(shoppingByClient))
  if (portions != null) p.set('portions', String(portions))
  if (meals != null) p.set('meals', String(meals))
  const qs = p.toString()

  return useQuery({
    queryKey: [
      'service-offers',
      offerId,
      'price',
      { persons, extraMeals, shoppingByClient, portions, meals },
    ],
    queryFn: () =>
      apiFetch<OfferPrice>(`/service-offers/${offerId}/price${qs ? `?${qs}` : ''}`),
    enabled: !!offerId,
    staleTime: 60_000,
    // Un clic sur « + » ne vide pas le récapitulatif : l'ancien total reste le temps de la réponse.
    placeholderData: (avant, requete) =>
      requete?.queryKey[1] === offerId ? avant : undefined,
  })
}
