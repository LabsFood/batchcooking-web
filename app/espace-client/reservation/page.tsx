'use client'

import { Suspense, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  CreditCard,
  Lock,
  ShoppingBasket,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'
import {
  MenuCard,
  MenuDialog,
  MenusError,
  MenusLoading,
  MenuFilterBar,
  NoMenus,
  useMenuFilters,
} from '@/components/menu/ChefMenuBrowser'
import { useChefPublic, weekLabel, type WeekCard, type PublicServiceOffer } from '@/lib/api/menus'
import { useAllergens, useDiets } from '@/lib/api/referentials'
import {
  bookingCardUrls,
  PAYMENT_METHOD_LABEL,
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
import { comprisLabel, personnesLabel, supplementsLabel } from '@/lib/offres/supplements'
import { offerEuros, offerSummary, platsLabel, useOfferPrice } from '@/lib/api/service-offers'
import { track } from '@/lib/analytics'
import { ContractBoxes, allTicked, consentsOf, type Ticks } from '@/components/client/ContractBoxes'
import { ChefLegalBlock } from '@/components/client/ChefLegalBlock'
import { consentGaps, neededGaps, type ContractGap } from '@/lib/api/contract'
import { MAX_DISHES, SLOTS, type StepId, STEPS } from '@/components/client/reservation/constantes'
import { Field, StepCard, Stepper } from '@/components/client/reservation/Etapes'
import { WhenField } from '@/components/client/reservation/WhenField'
import { SummaryCard } from '@/components/client/reservation/SummaryCard'
import RattachementFiscal, { isMonaco } from '@/components/client/monaco/RattachementFiscal'

function ReservationFlow() {
  const router = useRouter()
  const params = useSearchParams()

  // La page publique et la carte d'un chef arrivent ici avec leur choix deja
  // fait : on reprend au bon endroit plutot que de le redemander.
  const initialMeals = (params.get('meals') || '').split(',').filter(Boolean)
  const chefParam = params.get('chef')
  const offerParam = params.get('offer')

  const [chef, setChef] = useState<WeekCard | null>(null)
  const [step, setStep] = useState<StepId>('chef')

  const filters = useMenuFilters()
  const [openMenu, setOpenMenu] = useState<WeekCard | null>(null)
  const diets = useDiets([])
  const dietLabel = (code: string) => diets.find((d) => d.code === code)?.label ?? code

  /*
   * Le chef arrive de la page publique par son identifiant, mais sa carte
   * vient de l'API : on la retrouve dès que la semaine est chargée, une seule
   * fois, plutôt que de la reconstruire de mémoire.
   */
  /** L'offre retenue : sa durée fait le créneau, son prix fait le montant. */
  const [offerId, setOfferId] = useState<string>('')
  /** Le client fait ses courses lui-même — c'est le `shoppingByClient` de l'API. */
  const [coursesParMoi, setCoursesParMoi] = useState(false)
  const [reprise, setReprise] = useState(false)
  if (!reprise && chefParam && filters.menus.length > 0) {
    setReprise(true)
    const trouve = filters.menus.find((m) => m.chef.id === chefParam)
    if (trouve) {
      setChef(trouve)
      if (offerParam) {
        // Formule (et plats) choisis dans la carte : on passe aux détails.
        setOfferId(offerParam)
        setStep('infos')
      } else if (initialMeals.length > 0) {
        // Les plats arrivent cochés, la formule reste à choisir : la carte s'ouvre dessus.
        setOpenMenu(trouve)
      }
    }
  }

  // Step state
  const [selectedMeals, setSelectedMeals] = useState<string[]>(initialMeals)
  const [date, setDate] = useState<string>('')
  const [slot, setSlot] = useState<string>(SLOTS[0])
  /** L'instant exact envoyé à l'API. `''` tant qu'aucun créneau n'est retenu. */
  const [creneauIso, setCreneauIso] = useState('')
  /** `null` : les personnes que l'offre comprend, sans supplément par surprise. */
  const [personnesChoisies, setPersonnesChoisies] = useState<number | null>(null)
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

  const stepIndex = STEPS.findIndex((s) => s.id === step)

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
    setCoursesParMoi(!offre.shoppingIncluded)
  }
  const supplements = offre?.supplements ?? null
  const persons = personnesChoisies ?? supplements?.includedPersons ?? 2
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
    setCoursesParMoi(!o.shoppingIncluded)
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
  const tarif = useOfferPrice(offre?.id, {
    persons,
    extraMeals,
    shoppingByClient: coursesParMoi,
  })
  const prix = tarif.data ?? null

  const allergenes = useAllergens()
  const alertes = alertesAllergenes(meals, clientProfile?.allergies ?? [], refusAllergenes)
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
        paymentMethod: moyen,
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
          track('booking_requested', { persons, meals: selectedMeals.length, extraMeals, moyen })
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
          setErreur(
            reasonText(body) ?? apiMessage(e, 'La réservation n’a pas pu être enregistrée.'),
          )
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="card-shell rounded-2xl p-5">
        <div className="relative grid grid-cols-4 gap-2">
          <div className="absolute left-0 right-0 top-4 h-px bg-[rgba(31,42,55,0.08)]" />
          <div
            className="absolute left-0 top-4 h-px bg-amber transition-all"
            style={{ width: `${(stepIndex / (STEPS.length - 1)) * 100}%` }}
          />
          {STEPS.map((s, i) => {
            const reached = i <= stepIndex
            const current = i === stepIndex
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => i < stepIndex && setStep(s.id)}
                className="relative flex flex-col items-center text-center group disabled:cursor-not-allowed"
                disabled={i > stepIndex}
              >
                <span
                  className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center transition-all ${reached
                    ? current
                      ? 'bg-amber text-navy ring-4 ring-amber/20'
                      : 'bg-amber text-navy'
                    : 'bg-cream-deep text-ink-soft'
                    }`}
                >
                  <s.Icon className="w-4 h-4" />
                </span>
                <p
                  className={`mt-2 text-xs font-semibold ${reached ? 'text-navy' : 'text-ink-soft'
                    }`}
                >
                  {s.label}
                </p>
              </button>
            )
          })}
        </div>
      </div>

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
              ) : filters.isError ? (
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
            title="Quand et où on cuisine ?"
            subtitle={
              chef
                ? `Date, créneau, adresse — ${chef.chef.displayName} s'occupe du reste.`
                : 'Date, créneau, adresse — votre chef s\u2019occupe du reste.'
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
              <div className="space-y-4">
                {/* L'offre d'abord : sa durée décide des créneaux montrés. */}
                <Field label="Formule">
                  {fiche.isPending ? (
                    <div className="h-16 animate-pulse rounded-2xl bg-cream-soft" />
                  ) : offre ? (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber/40 bg-amber-soft p-3.5">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-navy">{offre.name}</span>
                        <span className="mt-0.5 block text-[11px] text-ink-soft">
                          {offerSummary(offre)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => chef && openCarte(chef)}
                        className="btn btn-outline shrink-0 text-xs"
                      >
                        Changer
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (chef ? openCarte(chef) : setStep('chef'))}
                      className="btn btn-outline text-xs"
                    >
                      Choisir une formule
                    </button>
                  )}
                  {platsHorsFormule && platsFixes != null && (
                    <p className="mt-2 flex items-start gap-2 rounded-2xl border border-amber/40 bg-amber-soft/50 px-3.5 py-2.5 text-[12px] leading-relaxed text-navy">
                      <UtensilsCrossed className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
                      <span>
                        « {offre?.name} » comprend {platsLabel(platsFixes)} : vous en avez
                        choisi {selectedMeals.length}. « Modifier les plats » rouvre la carte
                        du chef.
                      </span>
                    </p>
                  )}
                </Field>

                <WhenField
                  chefId={chef?.chef.id}
                  chefName={chef?.chef.displayName ?? null}
                  offerId={offre?.id}
                  date={date}
                  slot={slot}
                  onPick={(next) => {
                    setDate(next.date)
                    setSlot(next.slot)
                    setCreneauIso(next.startsAt)
                  }}
                />

                <Field label="Adresse">
                  <input
                    value={address}
                    onChange={(e) => setRue(e.target.value)}
                    autoComplete="street-address"
                    placeholder="15 rue de la Paix"
                    className="input-base"
                  />
                </Field>
                <div className="grid grid-cols-[120px_1fr] gap-3">
                  <Field label="Code postal">
                    <input
                      value={postcode}
                      onChange={(e) => setCp(e.target.value.replace(/\D/g, '').slice(0, 5))}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="06000"
                      className="input-base"
                    />
                  </Field>
                  <Field label="Ville">
                    <CityField bare id="booking-city" postcode={postcode} value={city} onChange={setVille} />
                  </Field>
                </div>
                {/* Monaco (06/12) : la déclaration va sur le compte, une fois pour toutes. */}
                {isMonaco(postcode) && (
                  <RattachementFiscal
                    id="reservation-rattachement-fiscal"
                    checked={rattache}
                    disabled={majProfil.isPending}
                    onChange={(checked) => majProfil.mutate({ frenchTaxResident: checked })}
                  />
                )}

                {/*
                  * Les deux compteurs qui font bouger le prix. Combien ils le
                  * font bouger, c'est l'API qui le dit : on affiche sa règle
                  * plutôt que de la deviner — elle se règle en console.
                  */}
                <div className="grid grid-cols-2 gap-3">
                  <Stepper
                    label="Personnes"
                    Icon={Users}
                    value={persons}
                    setValue={setPersonnesChoisies}
                    min={1}
                    max={20}
                    hint={
                      supplements
                        ? `${personnesLabel(supplements.includedPersons)} comprise${supplements.includedPersons > 1 ? 's' : ''}`
                        : undefined
                    }
                  />
                  {platsFixes == null && (
                    <Stepper
                      label="Plats en plus"
                      Icon={ChefHat}
                      value={extraMeals}
                      setValue={setExtraMeals}
                      min={0}
                      max={10}
                    />
                  )}
                </div>

                {prix && (
                  <p className="rounded-2xl bg-cream-soft px-4 py-3 text-[12px] leading-relaxed text-ink-mid">
                    {supplements
                      ? `Compris dans la formule : ${comprisLabel(supplements)}, puis ${supplementsLabel(supplements)}. `
                      : `${personnesLabel(prix.rules.includedPersons)} comprises dans la formule, puis ${offerEuros(prix.rules.extraPersonCents)} par personne. `}
                    {platsFixes == null &&
                      `Chaque plat en plus : ${offerEuros(prix.rules.extraMealCents)}. `}
                    {`Chaque plat est préparé pour ${personnesLabel(persons)}, et la liste de courses aussi.`}
                  </p>
                )}

                {/*
                  * Les courses suivent l'offre, et le client garde le dernier
                  * mot : s'il les fait lui-même, le forfait n'est pas facturé.
                  * C'est le `shoppingByClient` de l'API, dit à l'endroit.
                  */}
                {offre?.shoppingIncluded ? (
                  <button
                    type="button"
                    onClick={() => setCoursesParMoi((v) => !v)}
                    className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl transition-colors text-left ${coursesParMoi
                      ? 'bg-paper border border-[rgba(31,42,55,0.08)]'
                      : 'bg-amber-soft border border-amber/40'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${coursesParMoi ? 'bg-cream-deep text-ink-mid' : 'bg-amber text-navy'
                          }`}
                      >
                        <ShoppingBasket className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-navy">
                          {coursesParMoi
                            ? 'Je fais les courses moi-même'
                            : `${chef ? chef.chef.displayName.split(' ')[0] : 'Votre chef'} fait les courses`}
                        </p>
                        <p className="text-[11px] text-ink-soft">
                          {coursesParMoi
                            ? 'Le forfait courses n’est pas facturé.'
                            : offre.shoppingFeeCents > 0
                              ? `${offerEuros(offre.shoppingFeeCents)} — les ingrédients sont là avant la session`
                              : 'Offertes avec cette formule'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${coursesParMoi ? 'border-[rgba(31,42,55,0.2)]' : 'bg-amber border-amber text-navy'
                        }`}
                    >
                      {!coursesParMoi && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                  </button>
                ) : (
                  offre && (
                    <p className="flex items-center gap-3 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-paper p-3.5 text-[13px] text-ink-mid">
                      <ShoppingBasket className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
                      Les courses restent à votre charge : cette formule ne les
                      comprend pas.
                    </p>
                  )
                )}

                <Field label="Notes pour le chef (optionnel)">
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Allergies, goûts, codes d’entrée…"
                    className="input-base resize-none"
                  />
                </Field>
              </div>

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
              />
            </div>

            <div className="mt-6 flex items-center justify-between">
              <button
                onClick={() => (chef ? openCarte(chef) : setStep('chef'))}
                className="text-sm text-ink-mid hover:text-navy inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Modifier les plats
              </button>
              <button
                onClick={next}
                disabled={!offre || platsHorsFormule || !creneauIso || !adresseComplete}
                className="btn btn-primary disabled:opacity-50"
              >
                {/* Un bouton gris sans raison est une impasse : il dit ce qui
                    manque, et « Modifier les plats » rouvre la carte du chef. */}
                {!offre
                  ? 'Choisissez une formule'
                  : platsHorsFormule && platsFixes != null
                    ? `Choisissez ${platsLabel(platsFixes)}`
                    : !creneauIso
                    ? 'Choisissez un créneau'
                    : !adresseComplete
                      ? 'Indiquez l’adresse complète'
                      : 'Vérifier et réserver'}
                <ArrowRight className="w-4 h-4 icon-arrow" />
              </button>
            </div>
          </StepCard>
        )}

        {step === 'paiement' && (
          <StepCard
            key="paiement"
            title="Vérifiez, puis réservez"
            subtitle="La réservation est posée d’abord ; le paiement la confirme juste après."
          >
            <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
              <div className="space-y-4">
                <div className="rounded-2xl border border-[rgba(31,42,55,0.08)] bg-paper p-4">
                  <p className="font-display text-base font-bold text-navy">
                    Ce qui va se passer
                  </p>
                  <ol className="mt-2 space-y-2 text-[13px] leading-relaxed text-ink-mid">
                    <li>
                      <strong className="font-semibold text-navy">1.</strong> Vous
                      choisissez ci-dessous comment vous paierez, puis vous
                      enregistrez votre carte à l’écran suivant.{' '}
                      <strong>Rien n’est prélevé.</strong>
                    </li>
                    <li>
                      <strong className="font-semibold text-navy">2.</strong>{' '}
                      {chef?.chef.displayName ?? 'Votre batch cooker'} a{' '}
                      <strong>48 heures</strong> pour accepter votre demande. Sans
                      réponse ou en cas de refus, elle est annulée sans frais.
                    </li>
                    <li>
                      <strong className="font-semibold text-navy">3.</strong> C’est
                      son acceptation qui confirme la session. Vous avez alors{' '}
                      <strong>14 jours</strong> pour vous rétracter, depuis « Mes
                      sessions ».
                    </li>
                    <li>
                      <strong className="font-semibold text-navy">4.</strong> Le
                      paiement se fait <strong>après la session</strong>, avec le
                      moyen choisi. Annulation gratuite jusqu’à 48 heures avant.
                    </li>
                  </ol>
                </div>

                {/*
                  Le même choix que la formule : une ligne par moyen, le moyen retenu
                  se reconnaît à son cadre marine et à sa pastille pleine. Le bouton
                  radio natif reste dessous, pour le clavier et les lecteurs d'écran.
                */}
                <fieldset className="panel p-4 sm:p-5">
                  <legend className="sr-only">Comment paierez-vous ?</legend>
                  <p aria-hidden className="font-display text-base font-bold text-navy">
                    Comment paierez-vous ?
                  </p>
                  {moyens.isPending && chef ? (
                    <div role="status" aria-busy="true" className="mt-3 space-y-2">
                      <span className="sr-only">Chargement des moyens de paiement</span>
                      {[0, 1].map((i) => (
                        <div
                          key={i}
                          aria-hidden
                          className="h-16 animate-pulse rounded-xl bg-cream-deep motion-reduce:animate-none"
                        />
                      ))}
                    </div>
                  ) : !reservable ? (
                    <p className="mt-2 text-sm leading-relaxed text-ink-mid">
                      Ce batch cooker ne peut pas encore recevoir de paiement :
                      réservation impossible pour le moment.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {offerts.map((m) => {
                        const choisi = moyen === m
                        return (
                          <label
                            key={m}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-paper px-4 py-3 transition-colors ${
                              choisi
                                ? 'border-navy shadow-[inset_0_0_0_1px_var(--navy)]'
                                : 'border-[var(--line-strong)] hover:border-[rgba(31,42,55,0.32)]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="moyen"
                              value={m}
                              checked={choisi}
                              onChange={() => setMoyen(m)}
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-deep peer-focus-visible:ring-offset-2 ${
                                choisi ? 'border-navy bg-navy text-white' : 'border-[var(--line-strong)]'
                              }`}
                            >
                              {choisi && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 text-sm font-semibold text-navy">
                                {m === 'cb' ? (
                                  <CreditCard className="h-4 w-4 text-ink-soft" aria-hidden />
                                ) : (
                                  <Wallet className="h-4 w-4 text-ink-soft" aria-hidden />
                                )}
                                {PAYMENT_METHOD_LABEL[m]}
                              </span>
                              <span className="mt-0.5 block text-xs leading-relaxed text-ink-mid">
                                {m === 'cb'
                                  ? // CGV 7.3 : une session à moins de 48 h est prélevée dès l'acceptation.
                                    'Prélevée à la fin de la session, ou dès que le batch cooker accepte si la session a lieu dans moins de 48 heures.'
                                  : m === 'avance_immediate'
                                    ? 'Vous ne payez que 50 % : l’URSSAF prélève votre part après la session. Un rattachement à ce batch cooker est demandé s’il n’existe pas.'
                                    : 'Vous déclarez vos titres après la session ; sans déclaration sous 48 h, le reste est prélevé sur votre carte.'}
                              </span>
                            </span>
                          </label>
                        )
                      })}
                      {aMonaco && (
                        <p className="pt-1 text-sm leading-relaxed text-ink-mid">
                          À Monaco, le paiement se fait par carte bancaire uniquement,
                          sauf si vous êtes fiscalement rattaché à la France : cochez la
                          case sous votre adresse.
                        </p>
                      )}
                      <p className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-ink-soft">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                        Une carte est enregistrée dans tous les cas (CGV, article 7.2) :
                        elle sert aux courses, aux éventuels frais d’annulation, et de
                        secours si l’URSSAF ou le CESU ne couvrent pas la session.
                      </p>
                    </div>
                  )}
                </fieldset>

                {erreur && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl bg-amber-soft/70 px-4 py-3 text-[13px] leading-relaxed text-navy"
                  >
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-deep" aria-hidden />
                    {erreur}
                  </p>
                )}

                <AlerteAllergenes
                  alertes={alertes}
                  accepte={!alerteALire}
                  libelle={(code) => allergenes.find((a) => a.code === code)?.label ?? code}
                  onChange={(oui) =>
                    setPlatsAcceptes(oui ? alertes.map((a) => a.mealId) : [])
                  }
                  onRetirer={() => {
                    const signales = alertes.map((a) => a.mealId)
                    setSelectedMeals((ids) => ids.filter((id) => !signales.includes(id)))
                    setRefusAllergenes(null)
                  }}
                />

                {selectedMeals.length > 0 && allergiesADeclarer && (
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
                )}

                <ChefLegalBlock
                  identity={fiche.data?.legalIdentity}
                  displayName={chef?.chef.displayName}
                />

                {terms && (
                  <ContractBoxes
                    terms={terms}
                    gaps={cases}
                    ticks={ticks}
                    onChange={setTicks}
                    missing={manquantes}
                  />
                )}

                <button
                  type="button"
                  onClick={() => reserver()}
                  disabled={
                    !casesOk ||
                    !reservable ||
                    carte.isPending ||
                    creer.isPending ||
                    !offre ||
                    platsHorsFormule ||
                    !creneauIso ||
                    (selectedMeals.length > 0 && allergiesADeclarer) ||
                    alerteALire
                  }
                  className="btn btn-primary w-full justify-center disabled:opacity-60"
                >
                  {creer.isPending || carte.isPending
                    ? 'Enregistrement…'
                    : // Un bouton gris sans raison est une impasse : il dit ce qui manque.
                      alerteALire
                      ? 'Lisez l’alerte allergènes ci-dessus'
                      : 'Commander avec obligation de paiement'}
                  {!creer.isPending && !carte.isPending && (
                    <ArrowRight className="h-4 w-4 icon-arrow" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={prev}
                  className="w-full text-xs text-ink-soft hover:text-navy"
                >
                  ← Modifier les infos
                </button>
              </div>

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
                address={[address.trim(), `${postcode} ${city}`.trim()].filter(Boolean).join(', ')}
              />
            </div>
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
            onPick={pickOffer}
          />
        )}
        renderAction={({ menu, selected }) => {
          const fixe = offreCarte?.mealsIncluded ?? null
          const max = offreCarte ? (fixe ?? MAX_DISHES) : 0
          const horsFormule = fixe != null && selected.length > 0 && selected.length !== fixe
          return (
            <button
              type="button"
              onClick={() => chooseChef(menu, selected)}
              disabled={!offreCarte || selected.length > max || horsFormule}
              className="btn btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-55"
            >
              {!offreCarte
                ? 'Choisissez une formule'
                : selected.length > max
                  ? `${platsLabel(max)} au plus`
                  : fixe != null
                    ? `${selected.length}/${platsLabel(fixe)} · Continuer`
                    : `Continuer avec ${menu.chef.displayName.split(' ')[0]}`}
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
