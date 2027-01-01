'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import {
  MenuCard,
  MenuDialog,
  MenusError,
  MenusLoading,
  MenuFilterBar,
  NoMenus,
  useMenuFilters,
} from '@/components/menu/ChefMenuBrowser'
import {
  semaineParDefaut,
  useChefPublic,
  useWeekMenus,
  weekLabel,
  type PublicServiceOffer,
  type WeekCard,
} from '@/lib/api/menus'
import { useAllergens, useDiets } from '@/lib/api/referentials'
import { allergiesDeclarees } from '@/lib/allergenes'
import {
  bookingCardUrls,
  useChefPaymentMethods,
  useCreateBooking,
  useStartBookingCard,
  type RequestPaymentMethod,
} from '@/lib/api/bookings'
import { useApiFetch, ApiError } from '@/lib/api/client'
import { FormulePicker } from '@/components/menu/FormulePicker'
import { useMeProfile, useUpdateMeProfile } from '@/lib/api/me-profile'
import type { ClientProfile } from '@/lib/api/types'
import CityField from '@/components/chef/application/CityField'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { AllergyDeclaration } from '@/components/client/AllergyDeclaration'
import { AlerteAllergenes } from '@/components/client/AlerteAllergenes'
import { aAccepter, alertesAllergenes, type RefusAllergenes } from '@/lib/reservation/alertes'
import { adresseReservation, lireChoix, oublierChoix } from '@/lib/reservation/choix-en-attente'
import { personnesLabel, supplementsLabel } from '@/lib/offres/supplements'
import { coursesParDefaut, offerEuros, platsLabel, useOfferPrice } from '@/lib/api/service-offers'
import { descendreAuxPlats, platsManquants } from '@/lib/menu/plats-restants'
import { track } from '@/lib/analytics'
import { allTicked, consentsOf, type Ticks } from '@/components/client/ContractBoxes'
import { consentGaps, neededGaps, type ContractGap } from '@/lib/api/contract'
import { MAX_DISHES, SLOTS, type StepId, STEPS } from '@/components/client/reservation/constantes'
import { StepCard } from '@/components/client/reservation/Etapes'
import { EtapeQuandOu } from '@/components/client/reservation/EtapeQuandOu'
import { FilEtapes } from '@/components/client/reservation/FilEtapes'
import { WhenField } from '@/components/client/reservation/WhenField'
import { SummaryCard } from '@/components/client/reservation/SummaryCard'
import { useCodesResa } from '@/components/client/reservation/codes-resa'
import { aPayerResa, type PrixResa } from '@/components/client/reservation/PrixRecap'
import { EtapeRythme } from '@/components/client/reservation/EtapeRythme'
import { useRythmeResa } from '@/components/client/reservation/rythme-resa'
import { EtapePaiement } from '@/components/client/reservation/EtapePaiement'
import RattachementFiscal, { isMonaco } from '@/components/client/monaco/RattachementFiscal'

function ReservationFlow() {
  const router = useRouter()
  const params = useSearchParams()

  // La page publique et la carte d'un chef arrivent ici avec leur choix deja
  // fait : on reprend au bon endroit plutot que de le redemander.
  // Si la connexion a perdu l'adresse, le choix gardé avant elle (17/12,
  // LF-2026-0002). Lu une fois ; l'adresse le reporte aussitôt, voir plus bas.
  const [repris] = useState(() =>
    params.get('chef') || params.get('meals') ? null : lireChoix(),
  )
  const initialMeals = repris
    ? repris.meals
    : (params.get('meals') || '').split(',').filter(Boolean)
  const chefParam = repris?.chef ?? params.get('chef')
  const offerParam = repris?.offer ?? params.get('offer')
  const planParam = params.get('plan')
  useEffect(() => {
    // Arrivé par l'adresse ou repris, le choix gardé a servi : on l'efface.
    oublierChoix()
    // Repris, il passe dans l'adresse : il survit ainsi à un rechargement.
    if (repris) router.replace(adresseReservation(repris), { scroll: false })
  }, [repris, router])

  const [chef, setChef] = useState<WeekCard | null>(null)
  const [step, setStep] = useState<StepId>('chef')

  const filters = useMenuFilters()
  const [openMenu, setOpenMenu] = useState<WeekCard | null>(null)
  const diets = useDiets([])
  const dietLabel = (code: string) => diets.find((d) => d.code === code)?.label ?? code

  /*
   * Le chef arrive de la page publique par son identifiant, mais sa carte
   * vient de l'API : on la demande pour lui seul, une seule fois. La liste de la
   * semaine n'en montre que quarante, et sauterait un batch cooker complet.
   */
  const [semaineDuChoix] = useState(() => semaineParDefaut())
  const carteDuChoix = useWeekMenus(
    { week: semaineDuChoix, chef: chefParam ?? undefined },
    { enabled: !!chefParam },
  ).data?.data.find((m) => m.chef.id === chefParam)
  /** L'offre retenue : sa durée fait le créneau, son prix fait le montant. */
  const [offerId, setOfferId] = useState<string>('')
  /** Le client fait ses courses lui-même : c'est le `shoppingByClient` de l'API. */
  const [coursesParMoi, setCoursesParMoi] = useState(false)
  const [reprise, setReprise] = useState(false)
  if (!reprise && carteDuChoix) {
    setReprise(true)
    setChef(carteDuChoix)
    if (offerParam) {
      // Formule (et plats) choisis dans la carte : on passe aux détails.
      setOfferId(offerParam)
      setStep('infos')
    } else if (initialMeals.length > 0) {
      // Les plats arrivent cochés, la formule reste à choisir : la carte s'ouvre dessus.
      setOpenMenu(carteDuChoix)
    }
  }

  // Step state
  const [selectedMeals, setSelectedMeals] = useState<string[]>(initialMeals)
  const [date, setDate] = useState<string>('')
  const [slot, setSlot] = useState<string>(SLOTS[0])
  /** L'instant exact envoyé à l'API. `''` tant qu'aucun créneau n'est retenu. */
  const [creneauIso, setCreneauIso] = useState('')
  /** `null` : les personnes que l'offre comprend, sans supplément par surprise. */
  const [personnesChoisies, setPersonnesChoisies] = useState<number | null>(() => {
    // Le menu de la semaine arrive avec ses personnes.
    const n = Number(params.get('persons'))
    return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null
  })
  /** Les plats au-delà de ce que l'offre comprend. L'API les facture. */
  const [extraMeals, setExtraMeals] = useState(0)
  // Préremplie depuis le profil tant que le client n'y touche pas.
  const profil = useMeProfile()
  const majProfil = useUpdateMeProfile()

  const surFiche = profil.data?.profileType === 'client' ? (profil.data.profile as ClientProfile | null) : null
  const [rue, setRue] = useState<string | null>(null)
  const [cp, setCp] = useState<string | null>(null)
  const [ville, setVille] = useState<string | null>(null)
  const address = rue ?? surFiche?.addressStreet ?? ''
  const postcode = cp ?? surFiche?.addressPostalCode ?? ''
  const city = ville ?? surFiche?.addressCity ?? ''
  const adresseComplete = !!address.trim() && /^\d{5}$/.test(postcode) && !!city
  const [notes, setNotes] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  /** Ce que l'API a signalé en plus (allergène déclaré, allergènes non vérifiés). */
  const [refusAllergenes, setRefusAllergenes] = useState<RefusAllergenes | null>(null)
  /** Les plats signalés que le client réserve quand même : ceux qu'il a lus. */
  const [platsAcceptes, setPlatsAcceptes] = useState<string[]>([])
  // Recettes lot 1 : sans réponse sur les allergies, aucun menu ne se valide.
  const clientProfile = surFiche
  const allergiesADeclarer =
    !!profil.data && profil.data.profileType !== 'chef' && !clientProfile?.allergiesDeclaredAt

  /* Les plats peuvent venir de n'importe quel menu publié du batch cooker,
     pas seulement de celui de la semaine : on les retrouve dans sa fiche. */
  const ficheChef = useChefPublic(chef?.chef.id)
  const meals = useMemo(() => {
    if (!chef) return []
    const tous = [
      ...chef.dishes,
      ...(ficheChef.data?.dishes ?? []),
      ...(ficheChef.data?.menus ?? []).flatMap((m) => m.dishes ?? []),
    ]
    return selectedMeals.flatMap((id) => tous.find((d) => d.id === id) ?? [])
  }, [chef, ficheChef.data, selectedMeals])

  /*
   * Les offres du batch cooker. `GET /chefs/{id}` ne rend que les actives,
   * de la moins chère à la plus chère. Sans offre, il n'est pas réservable :
   * l'écran le dit et renvoie vers la demande sur-mesure.
   */
  const fiche = useChefPublic(chef?.chef.id)
  const offres = fiche.data?.serviceOffers ?? []
  const offre = offres.find((o) => o.id === offerId) ?? null
  /* La formule arrive de la carte par l'URL : ses courses suivent, comme
     quand on la choisit ici (`pickOffer`), dès que la fiche répond. */
  const [coursesReprises, setCoursesReprises] = useState(false)
  if (!coursesReprises && offerParam && offre?.id === offerParam) {
    setCoursesReprises(true)
    // Le menu de la semaine a déjà montré son prix et sa liste, courses par le batch cooker.
    setCoursesParMoi(planParam ? !offre.shoppingIncluded : coursesParDefaut(offre))
  }
  const supplements = offre?.supplements ?? null
  const comprises = supplements?.includedPersons ?? 2
  /* Le foyer du profil, s'il dépasse ce que la formule comprend (cahier du 23/12) : on
     cuisine pour tout le monde, et le supplément se lit sous le compteur. Plus petit, il
     ne réduit rien : le prix serait le même pour moins de portions. */
  const foyer = Math.min(20, (surFiche?.householdAdults ?? 0) + (surFiche?.householdKids ?? 0))
  const prerempli = personnesChoisies === null && foyer > comprises
  const persons = personnesChoisies ?? Math.max(foyer, comprises)
  /* Une formule à nombre de plats fixe : exactement autant de plats, ou aucun
     pour les choisir avec le batch cooker. L'API refuse le reste. */
  const platsFixes = offre?.mealsIncluded ?? null
  const platsHorsFormule =
    platsFixes != null && selectedMeals.length > 0 && selectedMeals.length !== platsFixes

  /* La formule se choisit dans la carte, avant les plats : son nombre de plats
     borne la sélection, sans aller-retour. Rien n'est pré-choisi. Une formule
     d'un autre chef ne compte pas ici. */
  const ficheCarte = useChefPublic(openMenu?.chef.id)
  const offresCarte = ficheCarte.data?.serviceOffers ?? []
  const offreCarte = offresCarte.find((o) => o.id === offerId) ?? null
  const pickOffer = (o: PublicServiceOffer) => {
    setOfferId(o.id)
    setCoursesParMoi(coursesParDefaut(o))
    // Une autre formule, d'autres personnes comprises : on repart d'elles.
    if (o.id !== offerId) setPersonnesChoisies(null)
    // Une formule à plats fixes ne vend pas de plat en plus.
    if (o.mealsIncluded) setExtraMeals(0)
    setCreneauIso('')
    setSlot('')
  }

  /*
   * Le prix ne se calcule plus ici du tout : l'API le rend, suppléments
   * compris, et dit les règles qu'elle a appliquées. Tant qu'il n'est pas
   * arrivé, on montre le prix de l'offre seule plutôt qu'un vide — mais c'est
   * celui de l'API qui s'affiche dès qu'il répond.
   */
  const codes = useCodesResa(
    offre && {
      serviceOfferId: offre.id,
      persons,
      extraMeals,
      shoppingByClient: coursesParMoi,
      ...(city ? { addressCity: city } : {}),
    },
  )
  /* Le récapitulatif avec code et carte n'a pas répondu : le prix de la formule reste lisible. */
  const tarif = useOfferPrice(codes.indisponible ? offre?.id : undefined, {
    persons,
    extraMeals,
    shoppingByClient: coursesParMoi,
  })
  const prix: PrixResa | null = codes.prix ?? tarif.data ?? null

  /* Sessions régulières (27/12) : la première se réserve ici, les suivantes sont gardées. */
  const rythme = useRythmeResa({
    regulier: params.get('regulier') === '1',
    offerId: offre?.id,
    startsAt: creneauIso,
  })

  const allergenes = useAllergens()
  // Un mot libre qui nomme un des quatorze (« lait ») compte aussi, comme dans l'API.
  const allergies = clientProfile ? allergiesDeclarees(clientProfile, allergenes) : null
  const alertes = alertesAllergenes(meals, allergies?.codes ?? [], refusAllergenes)
  const alerteALire = aAccepter(alertes, platsAcceptes)

  const creer = useCreateBooking()
  // CGV V1 5.1 (décision du 19/11) : le moyen se choisit ici, se paie après la session.
  const moyens = useChefPaymentMethods(chef?.chef.id)
  const [moyen, setMoyen] = useState<RequestPaymentMethod>('cb')
  const carte = useStartBookingCard()
  const apiFetch = useApiFetch()
  /*
   * Monaco (98000) se paie par carte uniquement (02/12) : l'avance immédiate et
   * le CESU sont des dispositifs français, pour un domicile en France. L'API
   * refuse aussi ces moyens pour une adresse à Monaco.
   */
  // Sauf pour un client fiscalement rattaché à la France (06/12), déclaré sur son compte.
  const rattache = !!clientProfile?.frenchTaxResidentAt
  const aMonaco = isMonaco(postcode) && !rattache
  const offerts: RequestPaymentMethod[] = moyens.data
    ? [
        ...(moyens.data.card ? (['cb'] as const) : []),
        ...(moyens.data.urssaf && !aMonaco ? (['avance_immediate'] as const) : []),
        ...(moyens.data.cesu && !aMonaco ? (['cesu'] as const) : []),
      ]
    : []
  const reservable = moyens.data?.card !== false
  /*
   * Un moyen choisi chez un batch cooker peut ne pas exister chez le suivant
   * (le CESU, l'URSSAF) : l'API refuserait alors la demande. On retombe sur le
   * premier moyen proposé. Ajustement pendant le rendu, pas dans un effet.
   */
  if (offerts.length > 0 && !offerts.includes(moyen)) setMoyen(offerts[0])
  // CGV V1 (art. 5.1) : trois cases séparées, jamais cochées d'avance.
  const terms = profil.data?.contractTerms
  const [ticks, setTicks] = useState<Ticks>({})
  const [manquantes, setManquantes] = useState<ContractGap[]>([])
  const cases = Array.from(
    new Set([
      ...neededGaps({
        chefShops: !!offre?.shoppingIncluded && !coursesParMoi,
        startsAt: creneauIso,
        windowDays: 21,
      }),
      ...manquantes,
    ]),
  )
  const casesOk = !terms || allTicked(cases, ticks)
  const accordsRestants = cases.filter((g) => !ticks[g]).length

  /** Ouvrir une carte. Changer de chef repart de zéro : les plats cochés
      appartiennent à la carte précédente, pas à celle-ci. */
  const openCarte = (menu: WeekCard) => {
    if (chef && menu.chef.id !== chef.chef.id) {
      setSelectedMeals([])
      setRefusAllergenes(null)
      setPlatsAcceptes([])
    }
    setOpenMenu(menu)
  }

  /** Retenir un chef depuis sa carte, avec les plats cochés dans la modale. */
  const chooseChef = (menu: WeekCard, dishes: string[]) => {
    setChef(menu)
    setSelectedMeals(dishes)
    setOpenMenu(null)
    setStep('infos')
  }

  const next = () => {
    const i = STEPS.findIndex((x) => x.id === step)
    if (i < STEPS.length - 1) setStep(STEPS[i + 1].id)
  }
  const prev = () => {
    const i = STEPS.findIndex((x) => x.id === step)
    if (i > 0) setStep(STEPS[i - 1].id)
  }

  /** Après la création : la page Stripe qui enregistre la carte (rien n'est prélevé). */
  function enregistrerCarte(id: string) {
    carte.mutate(
      { id, ...bookingCardUrls(id) },
      {
        onSuccess: ({ url }) => {
          window.location.href = url
        },
        // La demande existe : son détail propose d'enregistrer la carte à nouveau.
        onError: () => router.push(`/espace-client/commandes/${id}`),
      },
    )
  }

  /**
   * Réserver (CGV V1, décision du 19/11).
   *
   * L'API crée une **demande** avec le moyen choisi : rien n'est prélevé. On
   * enchaîne sur la page Stripe qui enregistre la carte, ce qui envoie la
   * demande au batch cooker ; il a 48 h pour accepter, et le prix est prélevé
   * après la session. Pour l'avance immédiate sans rattachement, on demande le
   * rattachement puis on réserve à nouveau : un rattachement en cours suffit.
   */
  function reserver(dejaRattache = false) {
    if (!offre || !date || !creneauIso) return
    setErreur(null)
    const acceptes = alertes
      .map((a) => a.mealId)
      .filter((id) => platsAcceptes.includes(id))
    creer.mutate(
      {
        serviceOfferId: offre.id,
        startsAt: creneauIso,
        persons,
        ...(extraMeals > 0 ? { extraMeals } : {}),
        addressLine: address.trim(),
        addressPostalCode: postcode,
        addressCity: city,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        shoppingByClient: coursesParMoi,
        // Le menu de la semaine est réservé, et ses « J'ai déjà » suivent dans la liste.
        ...(planParam && chef?.chef.id === chefParam ? { mealPlanId: planParam } : {}),
        paymentMethod: moyen,
        ...codes.choix,
        ...rythme.corps,
        ...(terms ? { consents: consentsOf(terms, ticks) } : {}),
        ...(selectedMeals.length > 0
          ? {
              // 1 personne = 1 portion (MajorD, 01/12) : l'API cuisine chaque plat pour
              // les personnes réservées, le client ne règle jamais de portions.
              meals: selectedMeals.slice(0, MAX_DISHES).map((mealId) => ({ mealId })),
            }
          : {}),
        ...(acceptes.length > 0 ? { acknowledgedMealIds: acceptes } : {}),
      },
      {
        onSuccess: (b) => {
          oublierChoix()
          track('booking_requested', { origine: 'formulaire', persons, meals: selectedMeals.length, extraMeals, moyen, rythme: rythme.valeur ?? 0 })
          enregistrerCarte(b.id)
        },
        onError: (e) => {
          /* Un 400 nomme ses champs depuis le 17/10 : on dit lequel plutôt
             que de recopier une phrase anglaise. */
          const body = (e instanceof ApiError ? e.body : null) as
            | ({ code?: string } & RefusAllergenes)
            | null
          if (body?.code === 'ALLERGEN_CONFLICT' || body?.code === 'ALLERGENS_UNVERIFIED') {
            // Pas une erreur : une alerte de plus à lire, au-dessus du bouton.
            setRefusAllergenes({ mealIds: body.mealIds ?? [], conflicts: body.conflicts ?? [] })
            return
          }
          if (body?.code === 'ALLERGIES_NOT_DECLARED') profil.refetch()
          if (body?.code === 'URSSAF_LINK_NONE' && !dejaRattache && chef) {
            apiFetch('/me/urssaf-links', { method: 'POST', body: { chefProfileId: chef.chef.id } })
              .then(() => reserver(true))
              .catch((err: unknown) =>
                setErreur(apiMessage(err, 'Le rattachement URSSAF n’a pas pu être demandé.')),
              )
            return
          }
          const gaps = consentGaps(body)
          if (gaps) {
            // Des textes plus récents : on les relit, et le client recoche.
            if (terms && gaps.version !== terms.version) {
              setTicks({})
              profil.refetch()
            }
            setManquantes(gaps.missing)
          }
          // Le seul 422 sans code propre : un créneau déjà commencé (page restée ouverte).
          const passe =
            e instanceof ApiError && e.status === 422 && body?.code === 'VALIDATION_FAILED'
          setErreur(
            passe
              ? 'Ce créneau est déjà passé : choisissez une autre date ou un autre horaire.'
              : (reasonText(body) ?? apiMessage(e, 'La réservation n’a pas pu être enregistrée.')),
          )
        },
      },
    )
  }

  const fil = <FilEtapes step={step} onGo={setStep} />
  const jour = date ? new Date(`${date}T12:00:00`) : null
  /** « mercredi 9 décembre, 9 h – 12 h » : la précision de la partie 1. */
  const quandLabel = jour
    ? [jour.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), slot]
        .filter(Boolean)
        .join(', ')
    : null
  /** « mer. 9 déc., 9 h – 12 h » : la barre du total, sur téléphone. */
  const quandCourt = jour
    ? [jour.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), slot]
        .filter(Boolean)
        .join(', ')
    : null
  /** La barre du total sur téléphone, aux deux dernières étapes. */
  const paye = prix && aPayerResa(prix, step === 'paiement' ? moyen : undefined, aMonaco)
  const total = {
    apresCredit: paye?.avantCents != null ? offerEuros(paye.cents) : null,
    avant: paye
      ? offerEuros(paye.avantCents ?? paye.cents)
      : offre
        ? offerEuros(offre.priceCents)
        : null,
    credit: paye?.creditPlusTardCents ? offerEuros(paye.creditPlusTardCents) : null,
    quand: quandCourt,
  }
  /* Ce que coûte une personne de plus : la règle de l'API, jamais devinée. */
  const personnesDetail = [
    prerempli ? `D’après votre profil : ${personnesLabel(foyer)} à la maison.` : null,
    supplements
      ? `${personnesLabel(supplements.includedPersons)} comprise${supplements.includedPersons > 1 ? 's' : ''} dans la formule, puis ${supplementsLabel(supplements)}.`
      : prix
        ? `${personnesLabel(prix.rules.includedPersons)} comprise${prix.rules.includedPersons > 1 ? 's' : ''} dans la formule, puis ${offerEuros(prix.rules.extraPersonCents)} par personne en plus.`
        : null,
    'Chaque plat et la liste de courses suivent ce nombre.',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="space-y-6">
      {/* Une seule cellule de grille : l'étape qui part et celle qui arrive se
          superposent le temps du fondu, sans s'empiler ni laisser de vide. */}
      {/*
        Une seule colonne, bornée : sans `minmax(0, 1fr)`, la colonne prenait la
        largeur de son contenu le plus large (la rangée de semaines qui défile),
        et toute la page s'élargissait à 830 px sur un téléphone — la carte d'un
        batch cooker sortait alors de l'écran.
      */}
      <div className="grid grid-cols-[minmax(0,1fr)]">
      <AnimatePresence>
        {step === 'chef' && (
          <StepCard
            key="chef"
            fil={fil}
            title="Avec quel batch cooker ?"
            subtitle={`Semaine ${weekLabel(filters.week)} — chaque chef compose sa carte. Ouvrez celle qui vous parle, puis choisissez vos plats dedans.`}
          >
            <MenuFilterBar filters={filters} />

            <p className="mt-5 text-sm text-ink-mid" aria-live="polite">
              {filters.isPending
                ? 'Lecture des cartes de la semaine…'
                : filters.menus.length === 0
                  ? 'Aucune carte ne correspond à votre recherche.'
                  : `${filters.menus.length} chef${filters.menus.length > 1 ? 's' : ''} disponible${filters.menus.length > 1 ? 's' : ''} cette semaine`}
            </p>

            <div className="mt-4">
              {filters.isPending ? (
                <MenusLoading />
              ) : filters.isLoadingError ? (
                <MenusError onRetry={filters.refetch} />
              ) : filters.menus.length === 0 ? (
                <NoMenus onReset={filters.reset} filtered={filters.active} filters={filters}>
                  <Link href="/espace-client/personnalisation" className="btn btn-primary text-xs">
                    Faire une demande sur mesure
                    <ArrowRight className="icon-arrow h-3.5 w-3.5" />
                  </Link>
                </NoMenus>
              ) : (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                  {filters.menus.map((menu, i) => (
                    <MenuCard
                      key={menu.chef.id}
                      menu={menu}
                      index={i}
                      onOpen={() => openCarte(menu)}
                      openLabel="Voir sa carte"
                      dietLabel={dietLabel}
                      semaine={filters.mode === 'semaine' ? filters.semaine : undefined}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Link
                href="/espace-client"
                className="inline-flex items-center gap-1.5 text-sm text-ink-mid hover:text-navy"
              >
                <ArrowLeft className="h-4 w-4" /> Retour au dashboard
              </Link>
              {chef && (
                <button onClick={() => setStep('infos')} className="btn btn-primary">
                  Continuer avec {chef.chef.displayName.split(' ')[0]}
                  <ArrowRight className="h-4 w-4 icon-arrow" />
                </button>
              )}
            </div>
          </StepCard>
        )}

        {step === 'infos' && (
          <StepCard
            key="infos"
            nu
            fil={fil}
            title="Quand et où ?"
            subtitle={
              chef
                ? `Le jour, l’heure et l’adresse : ${chef.chef.displayName} s’occupe du reste.`
                : 'Le jour, l’heure et l’adresse : votre batch cooker s’occupe du reste.'
            }
          >
            <EtapeQuandOu
              chefName={chef?.chef.displayName ?? null}
              formule={{
                chargement: fiche.isPending && !!chef,
                offre,
                plats: meals,
                horsFormule:
                  platsHorsFormule && platsFixes != null
                    ? `« ${offre?.name} » comprend ${platsLabel(platsFixes)} : vous en avez choisi ${selectedMeals.length}. « Changer la formule ou les plats » rouvre la carte du batch cooker.`
                    : null,
                onChanger: () => (chef ? openCarte(chef) : setStep('chef')),
              }}
              quand={{
                precision: quandLabel ?? undefined,
                contenu: (
                  <WhenField
                    chefId={chef?.chef.id}
                    chefName={chef?.chef.displayName ?? null}
                    offerId={offre?.id}
                    date={date}
                    slot={slot}
                    onPick={(choix) => {
                      setDate(choix.date)
                      setSlot(choix.slot)
                      setCreneauIso(choix.startsAt)
                    }}
                  />
                ),
              }}
              rythme={
                rythme.ouvert && chef && offre ? (
                  <EtapeRythme
                    valeur={rythme.valeur}
                    onChange={rythme.choisir}
                    premiere={creneauIso}
                    dates={rythme.dates}
                    deplacees={rythme.deplacees}
                    onDeplacer={rythme.deplacer}
                    chef={chef.chef}
                    offerId={offre.id}
                    joursAvant={rythme.joursAvant}
                  />
                ) : null
              }
              adresse={{
                rue: address,
                cp: postcode,
                onRue: setRue,
                onCp: setCp,
                ville: <CityField bare id="booking-city" postcode={postcode} value={city} onChange={setVille} />,
                // Monaco (06/12) : la déclaration va sur le compte, une fois pour toutes.
                monaco: isMonaco(postcode) ? (
                  <RattachementFiscal
                    id="reservation-rattachement-fiscal"
                    checked={rattache}
                    disabled={majProfil.isPending}
                    onChange={(checked) => majProfil.mutate({ frenchTaxResident: checked })}
                  />
                ) : null,
              }}
              personnes={{
                valeur: persons,
                onChange: setPersonnesChoisies,
                detail: personnesDetail,
                plats:
                  platsFixes == null
                    ? {
                        valeur: extraMeals,
                        onChange: setExtraMeals,
                        detail: prix ? `${offerEuros(prix.rules.extraMealCents)} par plat en plus.` : undefined,
                      }
                    : null,
              }}
              courses={{ parMoi: coursesParMoi, onChange: setCoursesParMoi }}
              notes={{ valeur: notes, onChange: setNotes }}
              bouton={{
                desactive: !offre || platsHorsFormule || !creneauIso || !adresseComplete,
                libelle: !offre
                  ? 'Choisissez une formule'
                  : platsHorsFormule && platsFixes != null
                    ? `Choisissez ${platsLabel(platsFixes)}`
                    : !creneauIso
                      ? 'Choisissez un créneau'
                      : !adresseComplete
                        ? 'Indiquez l’adresse complète'
                        : 'Continuer : vérifier et réserver',
              }}
              onContinuer={next}
              recap={
                <SummaryCard
                  chef={chef}
                  meals={meals}
                  date={date}
                  slot={slot}
                  persons={persons}
                  extraMeals={extraMeals}
                  offre={offre}
                  coursesParMoi={coursesParMoi}
                  prix={prix}
                  sansCredit={aMonaco}
                  rythme={rythme.recap}
                  address={adresseComplete ? `${address.trim()}, ${postcode} ${city}` : undefined}
                />
              }
              total={total}
            />
          </StepCard>
        )}

        {step === 'paiement' && (
          <StepCard
            key="paiement"
            nu
            fil={fil}
            title="Vérifiez, puis réservez"
            subtitle="Rien n’est prélevé aujourd’hui : la réservation est posée d’abord, le paiement vient après la session."
          >
            <EtapePaiement
              chefName={chef?.chef.displayName ?? null}
              alerte={
                <AlerteAllergenes
                  alertes={alertes}
                  accepte={!alerteALire}
                  libelle={(code) => allergenes.find((a) => a.code === code)?.label ?? code}
                  onChange={(oui) => setPlatsAcceptes(oui ? alertes.map((a) => a.mealId) : [])}
                  onRetirer={() => {
                    const signales = alertes.map((a) => a.mealId)
                    setSelectedMeals((ids) => ids.filter((id) => !signales.includes(id)))
                    setRefusAllergenes(null)
                  }}
                />
              }
              declaration={
                selectedMeals.length > 0 && allergiesADeclarer ? (
                  <div className="rounded-2xl border border-[rgba(31,42,55,0.08)] bg-paper p-4">
                    <p className="mb-3 text-sm font-semibold text-navy">
                      Vos allergies, avant de valider ce menu
                    </p>
                    <AllergyDeclaration
                      key={clientProfile?.allergiesDeclaredAt ?? 'jamais'}
                      profile={clientProfile}
                      consent={profil.data?.healthConsent}
                    />
                  </div>
                ) : null
              }
              paiement={{
                chargement: moyens.isPending && !!chef,
                reservable,
                offerts,
                moyen,
                onChange: setMoyen,
                aMonaco,
              }}
              codes={codes}
              accords={
                terms
                  ? { terms, cases, ticks, onChange: setTicks, manquantes }
                  : null
              }
              erreur={erreur}
              bouton={{
                desactive:
                  !casesOk ||
                  !reservable ||
                  carte.isPending ||
                  creer.isPending ||
                  !offre ||
                  platsHorsFormule ||
                  !creneauIso ||
                  (selectedMeals.length > 0 && allergiesADeclarer) ||
                  alerteALire,
                enCours: creer.isPending || carte.isPending,
                manque: alerteALire
                  ? 'Lisez l’alerte allergènes ci-dessus'
                  : selectedMeals.length > 0 && allergiesADeclarer
                    ? 'Déclarez vos allergies ci-dessus'
                    : !casesOk
                      ? accordsRestants === 1
                        ? 'Cochez le dernier accord pour commander'
                        : `Cochez les ${accordsRestants} accords pour commander`
                      : null,
              }}
              onReserver={() => reserver()}
              onRetour={prev}
              recap={
                <SummaryCard
                  chef={chef}
                  meals={meals}
                  date={date}
                  slot={slot}
                  persons={persons}
                  extraMeals={extraMeals}
                  offre={offre}
                  coursesParMoi={coursesParMoi}
                  prix={prix}
                  moyen={moyen}
                  sansCredit={aMonaco}
                  rythme={rythme.recap}
                  address={[address.trim(), `${postcode} ${city}`.trim()].filter(Boolean).join(', ')}
                />
              }
              total={total}
            />
          </StepCard>
        )}

      </AnimatePresence>
      </div>

      {/* La carte d'un chef : meme composant que sur le site public. Ici elle
          enchaine sur la suite de la reservation au lieu d'ouvrir la connexion. */}
      <MenuDialog
        menu={openMenu}
        onClose={() => setOpenMenu(null)}
        selected={selectedMeals}
        onSelectedChange={setSelectedMeals}
        dietLabel={dietLabel}
        /* La formule fixe le nombre de plats : rien à cocher avant de l'avoir
           choisie. Une formule d'avant le 19/11 (sans nombre) laisse libre. */
        maxDishes={offreCarte ? (offreCarte.mealsIncluded ?? MAX_DISHES) : 0}
        maxDishesFixed={offreCarte?.mealsIncluded != null}
        renderBeforeDishes={(menu) => (
          <FormulePicker
            chefName={menu.chef.displayName}
            loading={ficheCarte.isPending}
            offres={offresCarte}
            chosenId={offreCarte?.id ?? null}
            onPick={(o) => {
              pickOffer(o)
              if (selectedMeals.length === 0) descendreAuxPlats()
            }}
          />
        )}
        renderAction={({ menu, selected, plusTard }) => {
          const fixe = offreCarte?.mealsIncluded ?? null
          const max = offreCarte ? (fixe ?? MAX_DISHES) : 0
          const manque = offreCarte ? platsManquants(fixe, selected.length, plusTard) : null
          return (
            <button
              type="button"
              onClick={() => chooseChef(menu, selected)}
              disabled={!offreCarte || selected.length > max || manque !== null}
              className="btn btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-55"
            >
              {!offreCarte
                ? 'Choisissez une formule'
                : selected.length > max
                  ? `${platsLabel(max)} au plus`
                  : (manque ?? `Continuer avec ${menu.chef.displayName.split(' ')[0]}`)}
              <ArrowRight className="icon-arrow h-3.5 w-3.5" />
            </button>
          )
        }}
      />
    </div>
  )
}

export default function ReservationPage() {
  return (
    <Suspense fallback={null}>
      <ReservationFlow />
    </Suspense>
  )
}
