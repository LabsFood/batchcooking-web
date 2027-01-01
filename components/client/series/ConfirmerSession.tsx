'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { AlerteAllergenes } from '@/components/client/AlerteAllergenes'
import { allTicked, consentsOf, ContractBoxes, type Ticks } from '@/components/client/ContractBoxes'
import { carteLabel } from '@/components/client/commande/suite'
import { isMonaco } from '@/components/client/monaco/RattachementFiscal'
import { useCodesResa } from '@/components/client/reservation/codes-resa'
import { SummaryCard } from '@/components/client/reservation/SummaryCard'
import { useToast } from '@/components/shared/Toaster'
import { allergiesDeclarees } from '@/lib/allergenes'
import { track } from '@/lib/analytics'
import { bookingCardUrls, useStartBookingCard, type RequestPaymentMethod } from '@/lib/api/bookings'
import { ApiError, useApiFetch } from '@/lib/api/client'
import { consentGaps, neededGaps, type ContractGap } from '@/lib/api/contract'
import { useMeProfile } from '@/lib/api/me-profile'
import { useChefPublic, type WeekDish } from '@/lib/api/menus'
import { apiMessage } from '@/lib/api/messages'
import { useAllergens } from '@/lib/api/referentials'
import { useConfirmerSession, useProposerMenu, type PlatPropose, type SessionAConfirmer } from '@/lib/api/series'
import { platsLabel } from '@/lib/api/service-offers'
import type { ClientProfile } from '@/lib/api/types'
import { creneau, jourLong, maj, nomDuJour, rythmeLabel } from '@/lib/client/series'
import { REGULATED_ALLERGENS } from '@/lib/recipe-fields'
import { reasonText } from '@/lib/reason-codes'
import { aAccepter, alertesAllergenes, type RefusAllergenes } from '@/lib/reservation/alertes'
import { ChangerLaDate } from './ChangerLaDate'
import { PlatsSession, type PlatAffiche } from './PlatsSession'
import { RemplacerPlat } from './RemplacerPlat'

/**
 * Confirmer une session régulière (maquette validée par MajorD le 27/12) : les
 * plats de la dernière fois, ou un menu d'Artemis, les accords de cette session,
 * puis la demande part au batch cooker avec la carte déjà enregistrée. Ce que
 * l'écran ne montre pas (adresse, personnes, courses) est repris par l'API.
 */
export function ConfirmerSession({ session }: { session: SessionAConfirmer }) {
  const { series, date, previous } = session
  const router = useRouter()
  const toast = useToast()
  const apiFetch = useApiFetch()
  const confirmer = useConfirmerSession(date.id)
  const carte = useStartBookingCard()
  const proposer = useProposerMenu(date.id)
  const profil = useMeProfile()
  const fiche = useChefPublic(series.chef.id)
  const reglementes = useAllergens(REGULATED_ALLERGENS)

  const prenom = series.chef.displayName.split(' ')[0]
  const offre = fiche.data?.serviceOffers?.find((o) => o.id === series.serviceOffer.id) ?? null
  const client =
    profil.data?.profileType === 'client' ? (profil.data.profile as ClientProfile | null) : null
  const allergies = client ? allergiesDeclarees(client, reglementes) : null

  /* ── Les plats ── */
  const repris = previous?.meals ?? []
  /** `null` : ceux de la dernière fois. */
  const [choisis, setChoisis] = useState<string[] | null>(null)
  const [menu, setMenu] = useState<{ plats: PlatPropose[]; ids: string[] } | null>(null)
  /** Les menus d'Artemis déjà refusés : le suivant les évite. */
  const [vus, setVus] = useState<PlatPropose[]>([])
  const [aRemplacer, setARemplacer] = useState<string | null | undefined>(undefined)

  const carteDuChef = useMemo(() => {
    const par = new Map<string, WeekDish>()
    for (const d of [...(fiche.data?.dishes ?? []), ...(fiche.data?.menus ?? []).flatMap((m) => m.dishes ?? [])]) {
      par.set(d.id, d)
    }
    return par
  }, [fiche.data])

  const gardes = choisis ?? repris.map((m) => m.mealId)
  const affiches = menu?.ids ?? gardes
  const plats: PlatAffiche[] = affiches.flatMap((id): PlatAffiche[] => {
    const propose = [...(menu?.plats ?? []), ...vus].find((p) => p.id === id)
    const avant = repris.find((m) => m.mealId === id)
    const connu = carteDuChef.get(id)
    const base = connu ?? avant ?? propose
    if (!base) return []
    const nouveau = !!menu && !avant
    return [
      {
        id,
        name: base.name,
        imageUrl: base.imageUrl,
        detail:
          (nouveau && propose?.reason && maj(propose.reason)) ||
          connu?.description ||
          avant?.description ||
          propose?.mainIngredients.join(', ') ||
          null,
        absent: avant?.available === false,
        nouveau,
      },
    ]
  })
  const fixes = series.serviceOffer.mealsIncluded
  const compteFaux = fixes != null && affiches.length > 0 && affiches.length !== fixes
  const platAbsent = plats.some((p) => p.absent)

  const poser = (ids: string[]) => {
    setRefus(null)
    if (menu) setMenu({ ...menu, ids })
    else setChoisis(ids)
  }

  const demander = () => {
    const exclus = [...new Set([...vus, ...(menu?.plats ?? [])].filter((p) => p.changed).map((p) => p.id))]
    proposer.mutate(exclus, {
      onSuccess: ({ meals }) => {
        track('serie_menu_artemis', { autre: exclus.length > 0 })
        if (meals.length === 0) {
          toast.info(
            'Pas d’autre menu pour le moment',
            `Artemis n’a pas trouvé d’autres plats de ${prenom} qui conviennent à votre foyer.`,
          )
          return
        }
        if (menu) setVus((v) => [...v, ...menu.plats])
        setMenu({ plats: meals, ids: meals.map((m) => m.id) })
      },
      onError: (e) => toast.error('Artemis n’a pas pu préparer de menu', apiMessage(e, 'Réessayez dans un instant.')),
    })
  }

  /* ── Les allergènes : on prévient, le client décide ── */
  const [refus, setRefus] = useState<RefusAllergenes | null>(null)
  const [acceptes, setAcceptes] = useState<string[]>([])
  const alertes = alertesAllergenes(
    plats.map((p) => ({ id: p.id, name: p.name, allergens: carteDuChef.get(p.id)?.allergens })),
    allergies?.codes ?? [],
    refus,
  )
  const alerteALire = aAccepter(alertes, acceptes)

  /* ── Le prix et le paiement ── */
  const personnes = previous?.persons ?? offre?.supplements?.includedPersons ?? 2
  const extraMeals = previous?.extraMeals ?? 0
  const parMoi = previous?.shoppingByClient ?? false
  const moyen: RequestPaymentMethod = previous?.paymentMethod ?? 'cb'
  const codes = useCodesResa({
    serviceOfferId: series.serviceOffer.id,
    persons: personnes,
    extraMeals,
    shoppingByClient: parMoi,
    ...(previous?.addressCity ? { addressCity: previous.addressCity } : {}),
  })
  const [autreCarte, setAutreCarte] = useState(false)
  const carteConnue = carteLabel(previous?.card)
  const aEnregistrer = autreCarte || !carteConnue

  /* ── Les accords, à chaque session ── */
  const terms = profil.data?.contractTerms
  const [ticks, setTicks] = useState<Ticks>({})
  const [manquantes, setManquantes] = useState<ContractGap[]>([])
  const cases = Array.from(
    new Set([
      ...neededGaps({
        chefShops: !!offre?.shoppingIncluded && !parMoi,
        startsAt: date.startsAt,
        windowDays: 21,
      }),
      ...manquantes,
    ]),
  )
  const accordsRestants = cases.filter((g) => !ticks[g]).length
  const accordsOk = !!terms && allTicked(cases, ticks)

  const [erreur, setErreur] = useState<{ texte: string; aRegler?: string } | null>(null)
  const [enChangement, setEnChangement] = useState(false)
  const ouverte = date.state === 'held' || date.state === 'to_confirm'
  const enCours = confirmer.isPending || carte.isPending

  function envoyer(dejaRattache = false) {
    if (!terms) return
    setErreur(null)
    confirmer.mutate(
      {
        ...codes.choix,
        consents: consentsOf(terms, ticks),
        ...(choisis ? { meals: choisis.map((mealId) => ({ mealId })) } : {}),
        ...(alertes.length > 0
          ? { acknowledgedMealIds: alertes.map((a) => a.mealId).filter((id) => acceptes.includes(id)) }
          : {}),
        ...(autreCarte ? { newCard: true } : {}),
      },
      {
        onSuccess: (b) => {
          track('booking_requested', { origine: 'serie', persons: personnes, meals: gardes.length, moyen })
          const detail = `/espace-client/commandes/${b.id}`
          if (b.request?.state !== 'awaiting_card') {
            toast.success('Session confirmée', `${prenom} a 48 h pour l’accepter.`)
            router.push(detail)
            return
          }
          carte.mutate(
            { id: b.id, ...bookingCardUrls(b.id) },
            {
              onSuccess: ({ url }) => {
                window.location.href = url
              },
              onError: () => router.push(detail),
            },
          )
        },
        onError: (e) => {
          const body = (e instanceof ApiError ? e.body : null) as
            | ({ code?: string; bookingId?: string } & RefusAllergenes)
            | null
          if (body?.code === 'ALLERGEN_CONFLICT' || body?.code === 'ALLERGENS_UNVERIFIED') {
            setRefus({ mealIds: body.mealIds ?? [], conflicts: body.conflicts ?? [] })
            return
          }
          if (body?.code === 'URSSAF_LINK_NONE' && !dejaRattache) {
            apiFetch('/me/urssaf-links', { method: 'POST', body: { chefProfileId: series.chef.id } })
              .then(() => envoyer(true))
              .catch((err: unknown) =>
                setErreur({ texte: apiMessage(err, 'Le rattachement URSSAF n’a pas pu être demandé.') }),
              )
            return
          }
          const gaps = consentGaps(body)
          if (gaps) {
            // Des textes plus récents : on les relit, et le client recoche.
            if (gaps.version !== terms?.version) {
              setTicks({})
              profil.refetch()
            }
            setManquantes(gaps.missing)
          }
          setErreur({
            texte: reasonText(body) ?? apiMessage(e, 'La session n’a pas pu être confirmée.'),
            aRegler: body?.code === 'SERIES_UNPAID' ? body.bookingId : undefined,
          })
        },
      },
    )
  }

  const manque = !ouverte
    ? 'Choisissez d’abord un autre jour'
    : menu
      ? 'Gardez ce menu, ou reprenez vos plats'
      : platAbsent
        ? 'Remplacez le plat signalé'
        : compteFaux
          ? `Choisissez ${platsLabel(fixes)}`
          : alerteALire
            ? 'Lisez l’alerte allergènes ci-dessus'
            : !accordsOk && terms
              ? accordsRestants === 1
                ? 'Cochez le dernier accord'
                : `Cochez les ${accordsRestants} accords`
              : null

  const paiement: Record<RequestPaymentMethod, string> = {
    cb: aEnregistrer
      ? 'Vous enregistrez votre carte à l’étape suivante. Elle est débitée après la session.'
      : `Votre carte ${carteConnue} est débitée après la session.`,
    avance_immediate: 'Vous payez après la session, avec l’avance immédiate de l’URSSAF.',
    cesu: 'Vous payez après la session, en CESU préfinancé.',
  }

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/espace-client/commandes"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm text-ink-mid hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Mes sessions
        </Link>
        <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-navy lg:text-[28px]">
          {maj(jourLong(date.startsAt))}
        </h2>
        <p className="mt-1 text-sm text-ink-mid">
          {creneau(date.startsAt, date.endsAt)}, avec {series.chef.displayName}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="min-w-0 space-y-5">
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-amber-soft px-4 py-3 text-sm text-navy">
            {ouverte ? (
              <span>
                {date.proposedByChef && <>{prenom} vous propose cette nouvelle date. </>}
                <strong>À confirmer avant le {jourLong(date.confirmBy)}.</strong> Ensuite, le créneau
                est libéré, sans frais.
              </span>
            ) : (
              <span>
                <strong>
                  {date.state === 'skipped'
                    ? 'Vous avez passé cette date.'
                    : `${prenom} n’est plus disponible à cette date.`}
                </strong>{' '}
                Choisissez un autre jour pour confirmer une session.
              </span>
            )}
            <button
              type="button"
              onClick={() => setEnChangement(true)}
              className="min-h-10 font-semibold underline underline-offset-2"
            >
              {ouverte ? 'Changer la date' : 'Choisir un autre jour'}
            </button>
          </p>

          <PlatsSession
            plats={plats}
            propose={!!menu}
            prenom={prenom}
            enCours={proposer.isPending}
            manque={compteFaux ? `Votre formule comprend ${platsLabel(fixes)} : il en faut exactement autant.` : null}
            onDemander={demander}
            onGarder={() => {
              setChoisis(menu!.ids)
              setVus((v) => [...v, ...menu!.plats])
              setMenu(null)
            }}
            onReprendre={() => {
              setVus((v) => [...v, ...(menu?.plats ?? [])])
              setMenu(null)
            }}
            onRemplacer={setARemplacer}
            onAjouter={fixes != null && affiches.length < fixes ? () => setARemplacer(null) : undefined}
          />

          {!menu && (
            <>
              <AlerteAllergenes
                alertes={alertes}
                accepte={!alerteALire}
                libelle={(code) => reglementes.find((a) => a.code === code)?.label ?? code}
                onChange={(oui) => setAcceptes(oui ? alertes.map((a) => a.mealId) : [])}
                onRetirer={() => poser(gardes.filter((id) => !alertes.some((a) => a.mealId === id)))}
              />
              {terms && (
                <section className="card-shell rounded-2xl p-4 sm:p-6">
                  <h3 className="font-display text-lg font-bold text-navy">Vos accords pour cette session</h3>
                  <div className="-mx-3 mt-2">
                    <ContractBoxes
                      terms={terms}
                      gaps={cases}
                      ticks={ticks}
                      onChange={setTicks}
                      missing={manquantes}
                      presentation="liste"
                    />
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <SummaryCard
            chef={fiche.data ? { chef: fiche.data } : null}
            meals={plats}
            date={new Date(date.startsAt).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' })}
            slot={creneau(date.startsAt, date.endsAt)}
            persons={personnes}
            extraMeals={extraMeals}
            offre={offre}
            coursesParMoi={parMoi}
            prix={codes.prix}
            moyen={moyen}
            sansCredit={isMonaco(previous?.addressPostalCode ?? '') && !client?.frenchTaxResidentAt}
            address={
              previous?.addressLine
                ? `${previous.addressLine}, ${[previous.addressPostalCode, previous.addressCity].filter(Boolean).join(' ')}`
                : undefined
            }
            rythme={{
              valeur: `${rythmeLabel(series.everyWeeks)}, le ${nomDuJour(series.weekday)}`,
              detail: 'Vous ne confirmez que cette session.',
            }}
          />
          {erreur && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-amber-soft/70 px-4 py-3 text-[13px] leading-relaxed text-navy"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-deep" aria-hidden />
              <span>
                {erreur.texte}{' '}
                {erreur.aRegler && (
                  <Link
                    href={`/espace-client/commandes/${erreur.aRegler}/paiement`}
                    className="font-semibold underline underline-offset-2"
                  >
                    Régler cette session
                  </Link>
                )}
              </span>
            </p>
          )}
          <button
            type="button"
            onClick={() => envoyer()}
            disabled={!!manque || !accordsOk || enCours}
            className="btn btn-primary min-h-[3.25rem] w-full justify-center text-[15px] disabled:opacity-60"
          >
            {enCours ? 'Enregistrement…' : (manque ?? 'Confirmer avec obligation de paiement')}
            {!enCours && !manque && <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />}
          </button>
          <p className="text-center text-xs leading-relaxed text-ink-soft">
            {prenom} a 48 h pour accepter. {paiement[moyen]}
            {carteConnue && (
              <button
                type="button"
                onClick={() => setAutreCarte((v) => !v)}
                className="mx-auto mt-1 block min-h-10 font-semibold text-navy underline underline-offset-2"
              >
                {autreCarte ? `Garder ma carte ${carteConnue}` : 'Utiliser une autre carte'}
              </button>
            )}
          </p>
        </div>
      </div>

      {aRemplacer !== undefined && (
        <RemplacerPlat
          nom={plats.find((p) => p.id === aRemplacer)?.name ?? null}
          prenom={prenom}
          plats={fiche.data ? [...carteDuChef.values()].filter((d) => !affiches.includes(d.id)) : null}
          allergies={allergies}
          onChoisir={(id) => {
            poser(aRemplacer === null ? [...affiches, id] : affiches.map((x) => (x === aRemplacer ? id : x)))
            setARemplacer(undefined)
          }}
          onClose={() => setARemplacer(undefined)}
        />
      )}
      {enChangement && (
        <ChangerLaDate
          date={{ id: date.id, startsAt: date.startsAt }}
          chef={series.chef}
          offerId={series.serviceOffer.id}
          onClose={() => setEnChangement(false)}
        />
      )}
    </div>
  )
}
