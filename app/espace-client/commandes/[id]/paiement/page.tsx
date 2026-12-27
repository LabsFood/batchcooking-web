'use client'

import { Suspense, use, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BadgeEuro,
  CalendarRange,
  ChefHat,
  Clock,
  CreditCard,
  Info,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Ticket,
  Check,
  Copy,
} from 'lucide-react'
import { ApiError } from '@/lib/api/client'
import { reasonText } from '@/lib/reason-codes'
import {
  CESU_ISSUERS,
  useCardCheckout,
  useDeclareCesu,
  usePaymentOptions,
  useRequestUrssafLink,
  useSettleWithUrssaf,
  type CesuIssuer,
  type CesuMedium,
  type MethodOption,
  type PaymentMethodId,
  type PaymentOptions,
} from '@/lib/api/payments'
import { PAYMENT_METHODS } from '@/lib/client/payments'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { ArgentEnSecurite } from '@/components/shared/ArgentEnSecurite'
import { useOpenSupport } from '@/lib/api/messaging'
import MockSettlement from './MockSettlement'
import { useMeProfile } from '@/lib/api/me-profile'
import { consentGaps, useBookingConsents, type ContractGap } from '@/lib/api/contract'
import { ContractBoxes, allTicked, consentsOf, type Ticks } from '@/components/client/ContractBoxes'

/* ─────────────────────────────────────────────────────────────────────────────
   Règlement d'une prestation réalisée (FLOW-03).

   Une page et pas une modale : un paiement doit survivre à un rechargement,
   se partager par lien, et revenir de Stripe sur une URL. Le choix du moyen
   n'est pas cosmétique — il change le montant dû aujourd'hui, donc chaque
   option porte son montant, et c'est ce montant qui décide.

   Tout vient de `GET /me/bookings/{id}/payment-options` : l'état, les montants,
   les moyens que ce batch cooker accepte. Revenir de Stripe ne prouve rien —
   on relit l'état jusqu'à ce que l'API dise « réglé ».

   Les prestations de démonstration (identifiants `ord_…`) gardent leur écran
   simulé, `MockSettlement`, tant que la liste des prestations tourne sur les
   mocks.
   ───────────────────────────────────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const METHOD_ICON: Record<PaymentMethodId, typeof CreditCard> = {
  urssaf: BadgeEuro,
  card: CreditCard,
  cesu: Ticket,
}

const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  })

/** Les refus que le client peut comprendre ; le reste donne le message générique. */
const MESSAGES: Record<string, string> = {
  AMOUNT_MISMATCH: 'Le montant dû a changé. La page vient d’être mise à jour : vérifiez et recommencez.',
  BOOKING_NOT_DUE: 'Cette prestation n’a pas encore eu lieu.',
  CARD_PAYMENT_UNDER_WAY:
    'Un paiement par carte de cette prestation est déjà en cours. Attendez sa confirmation avant de choisir un autre moyen.',
  PAYMENT_MIX_NOT_ALLOWED:
    'Une partie est déjà réglée par un autre moyen : l’avance immédiate ne couvre qu’une prestation entière. Réglez le solde par carte.',
  CHEF_UNAVAILABLE: 'Ce batch cooker ne peut pas recevoir de paiement pour le moment. Réessayez plus tard.',
  URSSAF_REQUEST_PENDING: 'Votre demande est déjà transmise à l’URSSAF.',
  URSSAF_DOSSIER_MISSING: 'L’avance immédiate demande d’abord votre dossier URSSAF, dans Mon compte.',
  URSSAF_UNAVAILABLE:
    'L’URSSAF ne répond pas pour le moment : votre demande est gardée et renvoyée. Vous pouvez aussi choisir un autre moyen.',
}

const errorText = (error: unknown, fallback: string) => {
  if (!(error instanceof ApiError) || error.status === 0) return fallback
  const code = (error.body as { code?: string } | null)?.code ?? ''
  if (MESSAGES[code]) return MESSAGES[code]
  const reason = reasonText(error.body)
  if (reason) return reason
  if (error.status === 503) return 'Le paiement par carte n’est pas encore ouvert. Réessayez plus tard.'
  return fallback
}

export default function SettlementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  if (!UUID.test(id)) return <MockSettlement id={id} />
  // `useSearchParams` impose une frontière Suspense au rendu statique.
  return (
    <Suspense fallback={null}>
      <Settlement id={id} />
    </Suspense>
  )
}

function Settlement({ id }: { id: string }) {
  const back = useSearchParams().get('paiement')
  // De retour de Stripe : le webhook peut arriver quelques secondes après nous.
  const deRetour = back === 'succes'
  const options = usePaymentOptions(id, { watch: deRetour })
  /** Une minute sans confirmation : on le dit, sans cesser de relire l'état. */
  const [tarde, setTarde] = useState(false)
  useEffect(() => {
    if (!deRetour) return
    const minuteur = setTimeout(() => setTarde(true), 60_000)
    return () => clearTimeout(minuteur)
  }, [deRetour])

  if (options.isPending) {
    return (
      <Shell>
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-ink-soft" />
      </Shell>
    )
  }
  if (options.isLoadingError) {
    if (options.error instanceof ApiError && options.error.status === 404) return <NotFound />
    return (
      <Shell>
        <h1 className="font-display text-2xl font-bold text-navy">Impossible de charger le règlement</h1>
        <button onClick={() => options.refetch()} className="btn btn-primary mt-6 text-xs">
          Réessayer
        </button>
      </Shell>
    )
  }

  const data = options.data
  if (data.status === 'paid') return <Settled data={data} />
  if (data.status === 'not-due') {
    return <TooEarly date={longDate(data.startsAt)} bookingId={data.bookingId} />
  }
  if (data.status === 'processing') return <Processing data={data} />
  // Un refus peut dater d'un essai précédent sur la même page Stripe : on ne le
  // croit qu'une fois la minute passée.
  if (deRetour && !tarde) return <Confirming />
  if (deRetour && data.status !== 'failed') return <Tardive bookingId={data.bookingId} />
  return <Form data={data} cancelled={back === 'annule'} />
}

/** Ouvre la conversation avec l'équipe ; à défaut, la messagerie. */
function useEcrireEquipe() {
  const router = useRouter()
  const support = useOpenSupport()
  return {
    enCours: support.isPending,
    ecrire: () =>
      support.mutate(undefined, {
        onSuccess: (c) => router.push(`/espace-client/messages?c=${c.id}`),
        onError: () => router.push('/espace-client/messages'),
      }),
  }
}

/* ── Le choix du moyen ────────────────────────────────────────────────────── */

function Form({ data, cancelled }: { data: PaymentOptions; cancelled: boolean }) {
  const firstName = data.chef.displayName.split(' ')[0]
  const [method, setMethod] = useState<PaymentMethodId | null>(
    // CGV V1 : le moyen choisi à la réservation d'abord, s'il est encore possible.
    () =>
      data.methods.find((m) => m.available && m.id === data.chosenMethod)?.id ??
      data.methods.find((m) => m.available)?.id ??
      null,
  )
  const [cesuAmount, setCesuAmount] = useState('')
  // Seul l'e-CESU est proposé : le papier n'est plus accepté.
  const medium: CesuMedium = 'ecesu'
  const [issuer, setIssuer] = useState<CesuIssuer>('pluxee')
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** A21 : le dernier règlement a échoué ; l'encart se ferme dès qu'on relance. */
  const [echec, setEchec] = useState(data.status === 'failed')
  const equipe = useEcrireEquipe()
  const versMoyens = () =>
    document.getElementById('moyens')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const checkout = useCardCheckout(data.bookingId)
  const declare = useDeclareCesu(data.bookingId)
  const settle = useSettleWithUrssaf(data.bookingId)
  const link = useRequestUrssafLink(data.bookingId)

  /* CGV V1 : une réservation posée par le batch cooker ou l'équipe n'a pas
     encore les cases du client. `payment-options` les liste (`consentGaps`) :
     elles s'affichent dans le récapitulatif, juste au-dessus du bouton, et le
     même clic les enregistre puis lance le règlement (MajorD, 16/12). Un 409
     `CONTRACT_CONSENT_REQUIRED` reste rattrapé, au cas où la liste a changé. */
  const terms = useMeProfile().data?.contractTerms
  const consent = useBookingConsents()
  const [gaps, setGaps] = useState<ContractGap[]>(data.consentGaps ?? [])
  const [ticks, setTicks] = useState<Ticks>({})
  const pending = checkout.isPending || declare.isPending || settle.isPending || consent.isPending
  const casesOk = gaps.length === 0 || (!!terms && allTicked(gaps, ticks))
  const caughtGaps = (cause: unknown) => {
    const g = consentGaps(cause instanceof ApiError ? cause.body : null)
    if (!g) return false
    setGaps(g.missing)
    setError('Cochez les cases ci-dessus pour continuer.')
    return true
  }
  /** Enregistre les cases cochées, puis lance `action`. */
  function withConsents(action: () => void) {
    if (gaps.length === 0) return action()
    if (!terms || !allTicked(gaps, ticks)) return
    setError(null)
    consent.mutate(
      { id: data.bookingId, consents: consentsOf(terms, ticks) },
      {
        onSuccess: () => {
          setGaps([])
          action()
        },
        onError: (cause) => {
          setConfirming(false)
          setError(errorText(cause, 'Les cases n’ont pas été enregistrées. Réessayez.'))
        },
      },
    )
  }

  const remaining = data.amounts.remainingCents
  const chosen = data.methods.find((m) => m.id === method) ?? null
  const titresCents = Math.round((Number(cesuAmount.replace(',', '.')) || 0) * 100)
  const cesuMax = chosen?.maxCesuCents ?? remaining
  const cesuTooHigh = method === 'cesu' && titresCents > cesuMax
  const cesuEmpty = method === 'cesu' && titresCents <= 0

  function payByCard() {
    setError(null)
    setEchec(false)
    checkout.mutate(remaining, {
      // On quitte le site : le bouton reste verrouillé jusqu'à la redirection.
      onSuccess: (session) => window.location.assign(session.url),
      onError: (cause) =>
        caughtGaps(cause) ||
        setError(
          errorText(
            cause,
            'La page de paiement n’a pas pu s’ouvrir. Rien n’a été débité — réessayez dans un instant.',
          ),
        ),
    })
  }

  /**
   * Le client déclare le montant et l'émetteur, rien d'autre : la réception est
   * confirmée par le rapprochement du virement CRCESU sur le compte de Lab's Food.
   */
  function declareCesu() {
    if (cesuTooHigh || cesuEmpty) return
    setError(null)
    declare.mutate(
      { amountCents: titresCents, medium, issuer },
      {
        onError: (cause) =>
          caughtGaps(cause) ||
          setError(errorText(cause, 'La déclaration n’a pas été enregistrée. Réessayez dans un instant.')),
      },
    )
  }

  function confirmAdvance() {
    setError(null)
    settle.mutate(undefined, {
      onSuccess: () => setConfirming(false),
      onError: (cause) => {
        setConfirming(false)
        if (caughtGaps(cause)) return
        setError(
          errorText(cause, 'La confirmation n’est pas passée. Rien n’a été transmis à l’URSSAF — réessayez.'),
        )
      },
    })
  }

  return (
    <div className="space-y-6">
      <Link
        href={`/espace-client/commandes/${data.bookingId}`}
        className="inline-flex items-center gap-2 text-xs text-ink-mid hover:text-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Ma réservation
      </Link>

      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">{data.reference}</p>
        <h1 className="mt-1 font-display text-3xl font-bold leading-tight text-navy lg:text-4xl">
          Régler la prestation
        </h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-mid">
          <span className="inline-flex items-center gap-1.5">
            <ChefHat className="h-4 w-4 text-amber" /> {data.chef.displayName}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarRange className="h-4 w-4 text-amber" /> {longDate(data.startsAt)}
          </span>
        </p>
      </header>

      {cancelled && !error && (
        <Notice>Vous avez quitté la page de paiement. Rien n’a été débité.</Notice>
      )}
      {echec && (
        <ArgentEnSecurite
          espace="client"
          rassure={`Rien n’a été débité. Votre réservation ${data.reference} reste ouverte.`}
          raison="Le dernier règlement n’a pas abouti : la banque l’a refusé ou il a été interrompu. Vous pouvez recommencer, avec le moyen de votre choix."
          actions={[
            method === 'card'
              ? { label: 'Réessayer', onClick: payByCard, pending: checkout.isPending }
              : { label: 'Réessayer', onClick: versMoyens },
            { label: 'Payer autrement', onClick: versMoyens },
          ]}
        />
      )}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="space-y-5 lg:col-span-3">
          {data.methods.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(31,42,55,0.1)] bg-paper p-5 text-sm leading-relaxed text-ink-mid">
              <p className="font-display text-lg font-bold text-navy">Le paiement en ligne n’est pas encore ouvert</p>
              <p className="mt-1">
                Cette prestation ne peut pas être réglée ici pour le moment. Écrivez à l’équipe Lab’s Food : vous
                pourrez régler ici dès que ce sera fait.
              </p>
              <button
                type="button"
                onClick={equipe.ecrire}
                disabled={equipe.enCours}
                className="btn btn-primary mt-4 text-xs"
              >
                Écrire à l’équipe
              </button>
            </div>
          ) : (
            <fieldset id="moyens" className="scroll-mt-24">
              <legend className="mb-1 font-display text-lg font-bold text-navy">
                Comment souhaitez-vous régler ?
              </legend>
              <p className="mb-4 text-sm text-ink-mid">
                {firstName} accepte{' '}
                {data.methods.length === 1 ? 'un seul moyen' : `${data.methods.length} moyens`} de paiement. Le
                montant dû aujourd’hui change selon celui que vous choisissez.
              </p>

              {data.groceries && (
                <div className="mb-4 rounded-2xl border border-[rgba(31,42,55,0.08)] bg-cream-soft/60 px-4 py-3 text-[13px] leading-relaxed text-ink-mid">
                  <p className="font-semibold text-navy">Deux montants séparés</p>
                  <p className="mt-1">
                    Ici, la prestation (formule, forfait courses, suppléments).
                    <InfoPopover label="Que couvre l’avance immédiate ?">
                      Elle couvre la prestation. Les courses restent à régler par carte.
                    </InfoPopover>{' '}
                    Les courses se règlent à part, par carte uniquement :{' '}
                    {data.groceries.capturedCents != null
                      ? `${euros(data.groceries.capturedCents)} prélevés au total des tickets.`
                      : `seul le total des tickets est prélevé, ${euros(data.groceries.budgetCents)} au plus.`}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-ink-soft">
                    <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] line-through opacity-60">e-CESU</span>
                    pour les courses
                    <InfoPopover label="Pourquoi pas de e-CESU pour les courses ?">
                      Le CESU paie un service, pas des denrées. Les courses se règlent par carte.
                    </InfoPopover>
                    <InfoPopover label="Et la carte avec le e-CESU ?">
                      Le e-CESU couvre d’abord le service, la carte paie le reste.
                    </InfoPopover>
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {data.methods.map((option) => (
                  <MethodCard
                    key={option.id}
                    option={option}
                    active={method === option.id}
                    onSelect={() => setMethod(option.id)}
                    onRequestLink={() => link.mutate(data.chef.chefProfileId)}
                    linking={link.isPending}
                  >
                    {option.id === 'cesu' && method === 'cesu' && (
                      <div className="mt-3 space-y-3 rounded-2xl bg-cream-soft p-4">
                        {option.payeeNan && (
                          <div>
                            <p className="text-[13px] leading-relaxed text-ink-mid">
                              Depuis l’espace de votre émetteur (Edenred, Pluxee, Up, Bimpli…), renseignez ces
                              informations :
                            </p>
                            <CopyField label="Numéro d’affiliation (NAN)" value={option.payeeNan} />
                            {option.paymentReference && (
                              <CopyField label="Référence à indiquer" value={option.paymentReference} />
                            )}
                          </div>
                        )}
                        <div>
                          <label htmlFor="cesu" className="block text-[13px] font-semibold text-navy">
                            Montant réglé en titres CESU
                          </label>
                          <div className="mt-2 flex items-center gap-2">
                            <input
                              id="cesu"
                              inputMode="decimal"
                              value={cesuAmount}
                              onChange={(e) => setCesuAmount(e.target.value.replace(/[^\d.,]/g, ''))}
                              placeholder="0"
                              aria-invalid={cesuTooHigh}
                              aria-describedby="cesu-hint"
                              className={`w-32 rounded-xl border-[1.5px] bg-paper px-3 py-2 font-display text-lg font-bold tabular-nums text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber ${
                                cesuTooHigh ? 'border-red-400' : 'border-[rgba(31,42,55,0.14)]'
                              }`}
                            />
                            <span className="font-display text-lg font-bold text-ink-soft">€</span>
                          </div>
                          <p
                            id="cesu-hint"
                            className={`mt-2 text-[13px] ${cesuTooHigh ? 'font-semibold text-red-700' : 'text-ink-mid'}`}
                          >
                            {cesuTooHigh
                              ? `Vos titres dépassent ce qui reste à régler. Le maximum utilisable ici est ${euros(cesuMax)}.`
                              : 'Nous confirmerons la réception de vos titres. Le solde éventuel se règle ensuite par carte.'}
                          </p>
                        </div>
                        <label className="block text-[13px] font-semibold text-navy">
                          Émetteur
                          <select
                            value={issuer}
                            onChange={(e) => setIssuer(e.target.value as CesuIssuer)}
                            className="input-base mt-1.5"
                          >
                            {CESU_ISSUERS.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </MethodCard>
                ))}
              </div>
            </fieldset>
          )}
        </section>

        {/* Récapitulatif : ce que ce choix coûte, aujourd'hui et ensuite. */}
        <aside className="h-fit rounded-3xl bg-navy p-6 text-white lg:col-span-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber">Récapitulatif</p>
          <dl className="mt-4 space-y-2 text-sm">
            <Line label="Prix de la prestation TTC" value={euros(data.amounts.totalCents)} />
            {/* A22 : le détail HT / TVA, taux lu dans la réponse, jamais écrit ici. */}
            {data.amounts.htCents != null && data.amounts.vatRateBps != null && (
              <div className="space-y-0.5 pl-3 text-xs text-white/55">
                <div className="flex justify-between gap-3">
                  <span>dont prix HT</span>
                  <span className="tabular-nums">{euros(data.amounts.htCents)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>dont TVA à {(data.amounts.vatRateBps / 100).toLocaleString('fr-FR')} %</span>
                  <span className="tabular-nums">{euros(data.amounts.vatCents ?? 0)}</span>
                </div>
              </div>
            )}
            {data.amounts.paidCents > 0 && (
              <Line label="Déjà réglé" value={`− ${euros(data.amounts.paidCents)}`} accent />
            )}
            {method === 'urssaf' && chosen && (
              <Line
                label="Crédit d’impôt déduit immédiatement"
                value={`− ${euros(remaining - (chosen.debitedLaterCents ?? 0))}`}
                accent
              />
            )}
            {method === 'cesu' && titresCents > 0 && !cesuTooHigh && (
              <Line label="Titres CESU déclarés" value={`− ${euros(titresCents)}`} accent />
            )}
          </dl>
          <div className="my-4 border-t border-white/10" />
          <p className="text-xs text-white/60">À régler aujourd’hui sur le site</p>
          <p className="font-display text-4xl font-bold tabular-nums">
            {method === 'urssaf'
              ? euros(0)
              : method === 'cesu'
                ? euros(0)
                : euros(remaining)}
          </p>
          {method === 'cesu' && titresCents > 0 && !cesuTooHigh && remaining - titresCents > 0 && (
            <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-[13px] leading-relaxed">
              Solde de <strong>{euros(remaining - titresCents)}</strong> à régler par carte
              une fois vos titres confirmés.
            </p>
          )}
          <Suite
            etapes={
              method === 'urssaf' && chosen
                ? [
                    ['Maintenant', 'rien n’est encaissé sur le site.'],
                    [
                      'Ensuite',
                      `l’URSSAF prélève ${euros(chosen.debitedLaterCents ?? 0)} sur le compte de votre rattachement et le verse à Lab’s Food, qui paie ${firstName}.`,
                    ],
                  ]
                : method === 'cesu'
                  ? [
                      ['Maintenant', 'vous déclarez vos titres, rien n’est débité ici.'],
                      [
                        'À réception des titres',
                        'nous confirmons ; s’il reste un solde, vous le réglez par carte.',
                      ],
                      ...attestation(data.amounts.taxCreditCents),
                    ]
                  : [
                      ['Maintenant', `${euros(remaining)} débités une seule fois, sur la page sécurisée Stripe.`],
                      ['Dès le paiement confirmé', 'votre facture est rangée dans votre session.'],
                      ...attestation(data.amounts.taxCreditCents),
                    ]
            }
          />

          {terms && gaps.length > 0 && method && (
            <div className="mt-5 space-y-2">
              <p className="text-xs font-semibold text-white">Avant de confirmer, cochez :</p>
              <ContractBoxes
                terms={terms}
                gaps={gaps}
                ticks={ticks}
                onChange={setTicks}
                presentation="sombre"
              />
            </div>
          )}

          {method === 'card' && (
            <button onClick={() => withConsents(payByCard)} disabled={pending || !casesOk} className="btn btn-amber mt-5 w-full justify-center text-sm disabled:opacity-60">
              {checkout.isPending || consent.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Payer {euros(remaining)} par carte
            </button>
          )}
          {method === 'cesu' && (
            <button
              onClick={() => withConsents(declareCesu)}
              disabled={pending || cesuTooHigh || cesuEmpty || !casesOk}
              className="btn btn-amber mt-5 w-full justify-center text-sm disabled:opacity-60"
            >
              {(declare.isPending || consent.isPending) && <Loader2 className="h-4 w-4 animate-spin" />}
              Déclarer mes titres
            </button>
          )}
          {method === 'urssaf' &&
            (confirming ? (
              <div className="mt-5 rounded-2xl bg-white/10 p-4 text-[13px] leading-relaxed">
                <p>
                  Vous confirmez que la prestation du {longDate(data.startsAt)} a bien eu lieu.{' '}
                  Lab’s Food s’occupe de l’inscription et de la gestion administrative de la demande : rien n’est encaissé ici.
                </p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => withConsents(confirmAdvance)} disabled={pending || !casesOk} className="btn btn-amber flex-1 justify-center text-xs disabled:opacity-60">
                    {(settle.isPending || consent.isPending) && <Loader2 className="h-4 w-4 animate-spin" />}
                    Oui, je confirme
                  </button>
                  <button onClick={() => setConfirming(false)} className="px-3 text-xs font-semibold text-white/70 hover:text-white">
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirming(true)}
                disabled={pending || !chosen?.available || !casesOk}
                className="btn btn-amber mt-5 w-full justify-center text-sm disabled:opacity-60"
              >
                Confirmer la prestation
              </button>
            ))}

          <button
            type="button"
            onClick={equipe.ecrire}
            disabled={equipe.enCours}
            className="mt-3 block w-full text-center text-xs font-semibold text-white/80 underline underline-offset-2 hover:text-white disabled:opacity-50"
          >
            Une question avant de payer ? Écrire à l’équipe
          </button>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-white/50">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Paiement par carte sur une page sécurisée Stripe. Aucune donnée de carte ne transite par Lab’s Food.
          </p>
        </aside>
      </div>
    </div>
  )
}

function MethodCard({
  option,
  active,
  onSelect,
  onRequestLink,
  linking,
  children,
}: {
  option: MethodOption
  active: boolean
  onSelect: () => void
  onRequestLink: () => void
  linking: boolean
  children?: React.ReactNode
}) {
  const spec = PAYMENT_METHODS[option.id]
  const label = option.id === 'urssaf' ? `${spec.label} (crédit d’impôt 50 %)` : spec.label
  const Icon = METHOD_ICON[option.id]
  return (
    <div>
      <label
        className={`flex cursor-pointer gap-4 rounded-2xl border-[1.5px] p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber has-[:focus-visible]:ring-offset-2 ${
          !option.available
            ? 'cursor-not-allowed border-[rgba(31,42,55,0.08)] bg-cream-soft/60 opacity-70'
            : active
              ? 'border-navy bg-paper'
              : 'border-[rgba(31,42,55,0.1)] bg-paper hover:border-[rgba(31,42,55,0.26)]'
        }`}
      >
        <input
          type="radio"
          name="payment-method"
          className="sr-only"
          value={option.id}
          checked={active}
          disabled={!option.available}
          onChange={onSelect}
        />
        <span
          aria-hidden
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            active ? 'bg-navy text-amber' : 'bg-cream-soft text-navy'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="font-display text-base font-bold text-navy">{label}</span>
            {option.available &&
              (option.id === 'urssaf' ? (
                <span className="font-display text-lg font-bold text-terra">Rien à payer</span>
              ) : (
                <span className="font-display text-lg font-bold tabular-nums text-navy">
                  {euros(option.dueNowCents)}
                  <span className="ml-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                    à régler
                  </span>
                </span>
              ))}
          </span>
          <span className="mt-0.5 block text-[13px] font-semibold text-terra">{spec.tagline}</span>
          <span className="mt-1.5 block text-[13px] leading-relaxed text-ink-mid">{spec.detail}</span>
        </span>
      </label>

      {!option.available && option.reason && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 pl-4 text-[13px] text-ink-mid">
          <Info className="h-3.5 w-3.5 shrink-0 text-amber-deep" />
          {option.reason}
          {option.reasonCode === 'URSSAF_DOSSIER_MISSING' && (
            <Link href="/espace-client/compte/avance-immediate" className="font-semibold text-navy underline">
              Remplir mon dossier
            </Link>
          )}
          {option.reasonCode === 'URSSAF_LINK_NONE' && (
            <button onClick={onRequestLink} disabled={linking} className="font-semibold text-navy underline disabled:opacity-60">
              {linking ? 'Demande en cours…' : 'Demander le rattachement'}
            </button>
          )}
        </p>
      )}
      {option.available && children}
    </div>
  )
}

/* ── États ────────────────────────────────────────────────────────────────── */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto max-w-lg py-12 text-center"
    >
      {children}
    </motion.div>
  )
}

/** Vers la réservation quand elle existe ; sinon, faute de mieux, vers les demandes. */
const BackLink = ({ bookingId }: { bookingId?: string }) => (
  <Link
    href={bookingId ? `/espace-client/commandes/${bookingId}` : '/espace-client/personnalisation'}
    className="btn btn-primary mt-6 text-xs"
  >
    <ArrowLeft className="h-4 w-4" />
    {bookingId ? 'Ma réservation' : 'Mes demandes'}
  </Link>
)

function NotFound() {
  return (
    <Shell>
      <h1 className="font-display text-2xl font-bold text-navy">Prestation introuvable</h1>
      <p className="mt-2 text-sm text-ink-mid">
        Rien à régler ici : cette prestation n’existe pas ou ne vous appartient pas.
      </p>
      <BackLink />
    </Shell>
  )
}

function TooEarly({ date, bookingId }: { date: string; bookingId: string }) {
  return (
    <Shell>
      <h1 className="font-display text-2xl font-bold text-navy">La prestation n’a pas eu lieu</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-mid">
        Le règlement s’ouvre une fois votre batch cooker passé, le {date}. Rien ne vous est demandé avant.
      </p>
      <BackLink bookingId={bookingId} />
    </Shell>
  )
}

/** De retour de Stripe, avant que sa confirmation ne nous soit parvenue. */
function Confirming() {
  return (
    <Shell>
      <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber" />
      <h1 className="mt-4 font-display text-2xl font-bold text-navy">Confirmation du paiement…</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-mid">
        Votre banque nous confirme le paiement. Cela prend quelques secondes : cette page se met à jour toute
        seule.
      </p>
    </Shell>
  )
}

/** Une minute a passé sans réponse : le client sait quoi faire, et surtout ne pas repayer. */
function Tardive({ bookingId }: { bookingId: string }) {
  const equipe = useEcrireEquipe()
  return (
    <Shell>
      <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-soft text-amber-deep">
        <Clock className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-navy">La confirmation tarde un peu</h1>
      <p role="status" className="mt-2 text-sm leading-relaxed text-ink-mid">
        Votre banque n’a pas encore confirmé le paiement. Ne payez pas une seconde fois : vous pouvez quitter cette
        page, votre réservation affichera « Réglée » dès la confirmation.
      </p>
      <div className="flex flex-wrap justify-center gap-x-3">
        <BackLink bookingId={bookingId} />
        <button
          type="button"
          onClick={equipe.ecrire}
          disabled={equipe.enCours}
          className="btn btn-outline mt-6 text-xs"
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          Écrire à l’équipe
        </button>
      </div>
    </Shell>
  )
}

/** Quelqu'un d'autre a la main : Lab's Food (CESU) ou l'URSSAF. */
function Processing({ data }: { data: PaymentOptions }) {
  return (
    <Shell>
      <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-soft text-amber-deep">
        <Clock className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-navy">Règlement en cours</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-mid">
        Votre demande est enregistrée pour {data.reference}. Elle attend une confirmation : celle de
        Lab’s Food pour des titres CESU, celle de l’URSSAF pour une avance immédiate{' '}
        <InfoPopover label="Quand part la demande à l’URSSAF ?">
          La demande d’avance immédiate part à l’URSSAF dès que votre facture est établie, après la
          séance : vous la recevez par email.
        </InfoPopover>
        . Rien d’autre à faire : cette page se met à jour toute seule.
      </p>
      <BackLink bookingId={data.bookingId} />
    </Shell>
  )
}

function Settled({ data }: { data: PaymentOptions }) {
  return (
    <Shell>
      <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint text-mint-ink">
        <ShieldCheck className="h-6 w-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-navy">Réglée.</h1>
      <p className="mt-2 text-sm text-ink-mid">
        {euros(data.amounts.paidCents)} réglés sur {data.reference}.
      </p>
      <BackLink bookingId={data.bookingId} />
    </Shell>
  )
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: 'error' }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
        tone === 'error' ? 'bg-red-100 text-red-700' : 'bg-cream-soft text-ink-mid'
      }`}
    >
      {children}
    </p>
  )
}

/** L'étape de l'attestation fiscale, quand la prestation ouvre un crédit d'impôt. */
function attestation(creditCents: number): [string, string][] {
  if (creditCents <= 0) return []
  return [
    [
      `Début ${new Date().getFullYear() + 1}`,
      `votre attestation fiscale, avec ${euros(creditCents)} de crédit d’impôt.`,
    ],
  ]
}

/** A22 : ce qui se passe, et quand, pour le moyen choisi. */
function Suite({ etapes }: { etapes: [string, string][] }) {
  return (
    <ol className="mt-4 space-y-1.5 rounded-2xl bg-white/[0.08] px-3.5 py-3">
      {etapes.map(([quand, quoi], i) => (
        <li key={quand} className="flex gap-2.5 text-[12.5px] leading-relaxed text-white/85">
          <span
            aria-hidden
            className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold"
          >
            {i + 1}
          </span>
          <span>
            <strong className="text-white">{quand}</strong> : {quoi}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Line({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-white/70">{label}</dt>
      <dd className={`shrink-0 tabular-nums ${accent ? 'font-semibold text-mint' : 'text-white'}`}>{value}</dd>
    </div>
  )
}

/** Une information à recopier chez l’émetteur CESU, avec son bouton « Copier ». */
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[rgba(31,42,55,0.08)] bg-paper px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-soft">{label}</span>
        <span className="block truncate font-mono text-[15px] font-bold text-navy">{value}</span>
      </span>
      <button
        type="button"
        onClick={copy}
        className="btn btn-outline shrink-0 px-3 py-1.5 text-xs"
        aria-label={`Copier : ${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {copied ? 'Copié' : 'Copier'}
      </button>
    </div>
  )
}
