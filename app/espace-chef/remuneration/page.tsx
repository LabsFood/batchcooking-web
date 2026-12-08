'use client'

import GroceriesStatementCard from '@/components/chef/GroceriesStatementCard'
import RibCard from '@/components/chef/RibCard'
import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertTriangle,
  Check,
  CreditCard,
  ExternalLink,
  FileCheck2,
  Info,
  Loader2,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import ChefPage, { Card } from '@/components/chef/ChefPage'
import ApprovalGate from '@/components/chef/ApprovalGate'
import ChefLegalForm from '@/components/chef/ChefLegalForm'
import { StripeGuide, StripeProgress, StripeVirementsLigne } from '@/components/chef/StripeOnboarding'
import { useToast } from '@/components/shared/Toaster'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { apiMessage } from '@/lib/api/messages'
import { useAuth } from '@/lib/auth-context'
import {
  SAP_LABEL,
  statutLabel,
  useSapProfile,
  useCesuFee,
  useSaveSapProfile,
  useConfirmSepaMandate,
  useSepaMandate,
  useSepaMandateCheckout,
  useStripeDashboardLink,
  useStripeLink,
  useStripeStatus,
  type SapDeclarationType,
  type SapInput,
} from '@/lib/api/chef-money'

/* ─────────────────────────────────────────────────────────────────────────────
   Mode de rémunération.

   L'écran proposait de basculer entre deux « modes de versement » avec un
   préavis de N jours — une mécanique qui n'existe nulle part dans l'API. Ce
   qui existe, et qui décide vraiment de la façon dont l'argent circule, c'est
   trois choses que personne ne pouvait régler :

   - **la déclaration SAP.** Le batch cooker déclare son activité en son nom
     (numéro NOVA) ; ce numéro sert à vérifier son dossier. Lab's Food facture
     le client et règle le batch cooker au prix net ;
   - **le compte Stripe** qui reçoit les virements ;
   - **le mandat SEPA** qui autorise Lab's Food à prélever sa commission. Il
     se signe sur une page Stripe (l'IBAN ne passe jamais par nous) ; au
     retour, `?mandat=signe&session_id=…` l'active aussitôt. Sans lui, ni le
     CESU ni l'avance immédiate ne sont proposés aux clients : leur commission
     ne peut être que prélevée.

   L'avance immédiate URSSAF est en lecture seule parce que c'est l'équipe
   qui l'instruit. Les titres CESU sont encaissés sur le NAN de Lab's Food
   (Lab’s Food), qui reverse sa part au batch cooker : il n'a
   plus de NAN à renseigner, seulement à choisir s'il accepte le CESU, en
   connaissant les frais de traitement et d'encaissement appliqués.
   ───────────────────────────────────────────────────────────────────────────── */

const VOIES: { id: SapDeclarationType; titre: string; quoi: string; pour: string }[] = [
  {
    id: 'type_a_nova',
    titre: SAP_LABEL.type_a_nova,
    quoi: 'Vous déclarez votre activité de service à la personne en votre nom, avec un numéro NOVA obtenu auprès de la DDETS.',
    pour: 'Lab’s Food facture vos clients et vous règle le prix net de vos prestations. Votre numéro NOVA sert à vérifier votre dossier.',
  },
]

export default function ChefPayoutModePage() {
  // `useSearchParams` (retour de la page Stripe) impose une frontière Suspense.
  return (
    <Suspense fallback={null}>
      <PayoutMode />
    </Suspense>
  )
}

function PayoutMode() {
  const toast = useToast()
  const { user } = useAuth()
  const sap = useSapProfile()
  const cesuFee = useCesuFee()
  // « 10 % de frais » quand le taux est connu, sinon « des frais » : la phrase
  // reste juste même si l'appel échoue.
  const fraisCesu =
    cesuFee.data != null
      ? `${(cesuFee.data.feeBps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} % de frais`
      : 'des frais'
  const save = useSaveSapProfile()
  const stripe = useStripeStatus()
  const lien = useStripeLink()
  const tableauDeBord = useStripeDashboardLink()
  const sepa = useSepaMandate()
  const mandat = useSepaMandateCheckout()
  const confirmer = useConfirmSepaMandate()
  const retour = useSearchParams()
  const router = useRouter()
  const traite = useRef(false)
  // Revenu par `refresh_url` : on rouvre un lien neuf, l'encart le dit en attendant.
  const [lienExpire, setLienExpire] = useState(() => retour.get('stripe') === 'expire')

  /* Retour de l'inscription Stripe (`return_url`/`refresh_url` du backend).
     `expire` : le lien a servi ou expiré, Stripe demande d'en refaire un.
     `retour` : terminé ou « plus tard » ; l'état vient du webhook. */
  useEffect(() => {
    const etape = retour.get('stripe')
    if (!etape || traite.current) return
    traite.current = true
    router.replace('/espace-chef/remuneration', { scroll: false })
    if (etape === 'expire') ouvrirStripe()
    else stripe.refetch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retour, router])

  function ouvrirStripe() {
    // L'e-mail sert seulement à créer le compte, la première fois.
    lien.mutate(stripe.data?.stripeAccountId ? undefined : user?.email, {
      onSuccess: (r) => {
        if (r?.url) window.location.href = r.url
        else toast.error('Stripe n’a pas renvoyé de lien')
      },
      onError: (e) => {
        setLienExpire(false)
        toast.error('Le lien n’a pas pu être créé', apiMessage(e))
      },
    })
  }

  /* De retour de la page Stripe. Le webhook active aussi le mandat : confirmer
     ici évite seulement d'attendre qu'il arrive. On nettoie l'adresse pour
     qu'un rechargement ne rejoue rien. */
  useEffect(() => {
    const issue = retour.get('mandat')
    if (!issue || traite.current) return
    traite.current = true
    const sessionId = retour.get('session_id')
    router.replace('/espace-chef/remuneration', { scroll: false })
    if (issue === 'annule') {
      toast.info('Mandat non signé', 'Vous pourrez le signer quand vous voudrez.')
      return
    }
    if (issue === 'signe' && sessionId) {
      confirmer.mutate(sessionId, {
        onSuccess: () =>
          toast.success('Mandat signé', 'Il est rangé dans vos documents.'),
        onError: (e) =>
          toast.error('Le mandat n’a pas pu être confirmé', apiMessage(e)),
      })
    }
  }, [retour, router, toast, confirmer])

  function signer() {
    // Retour par la page publique : un espace connecté renvoyait à la connexion.
    mandat.mutate(`${window.location.origin}/retour-stripe?vers=/espace-chef/remuneration`, {
      onSuccess: (r) => {
        if (r?.url) window.location.href = r.url
        else toast.error('Stripe n’a pas renvoyé de page de signature')
      },
      onError: (e) => toast.error('Le mandat n’a pas pu être préparé', apiMessage(e)),
    })
  }
  const mandatActif = sepa.data?.status === 'active'

  const d = sap.data
  const [brouillon, setBrouillon] = useState<SapInput | null>(null)
  const v = brouillon

  const enCoop = d?.declarationType === 'type_b_cooperative'
  /** `versNova` : « J’ai reçu ma propre déclaration », la coopérative cède la place au NOVA. */
  const ouvrir = (versNova = false) => {
    if (!d) return
    setBrouillon({
      declarationType: enCoop && !versNova ? 'type_b_cooperative' : 'type_a_nova',
      novaCode: d.novaCode ?? '',
      acceptsCesu: d.acceptsCesu,
    })
  }

  function enregistrer() {
    if (!v) return
    const nova = v.declarationType === 'type_a_nova'
    if (nova && !/^SAP\d{9}$/i.test((v.novaCode ?? '').replace(/\s/g, ''))) {
      toast.error(
        'Numéro NOVA incomplet',
        'Il s’écrit SAP suivi des 9 chiffres du SIREN, par exemple SAP123456789.',
      )
      return
    }
    const corps: SapInput = {
      declarationType: v.declarationType,
      acceptsCesu: v.acceptsCesu,
      ...(nova && { novaCode: (v.novaCode ?? '').replace(/\s/g, '').toUpperCase() }),
    }
    save.mutate(corps, {
      onSuccess: () => {
        setBrouillon(null)
        toast.success('Déclaration enregistrée')
      },
      onError: (e) => toast.error('La déclaration n’a pas été enregistrée', apiMessage(e)),
    })
  }

  return (
    <ChefPage
      title="Mode de rémunération"
      subtitle="Votre déclaration SAP, où vous êtes payé, et comment la commission est prélevée."
    >
      <div className="space-y-5">
        <ApprovalGate quoi="Votre déclaration s’enregistre" />

        {/* ── La voie de déclaration ───────────────────────────────────── */}
        <Card
          title="Ma déclaration SAP"
          action={
            d && !v ? (
              <button onClick={() => ouvrir()} className="btn btn-outline text-xs">
                Modifier
              </button>
            ) : undefined
          }
        >
          {sap.isPending ? (
            <div className="h-24 animate-pulse rounded-2xl bg-cream-soft" />
          ) : sap.isError ? (
            <p className="text-[13px] text-ink-soft">{apiMessage(sap.error)}</p>
          ) : v ? (
            <>
              {v.declarationType === 'type_b_cooperative' ? (
                <p className="text-sm font-semibold text-navy">
                  {SAP_LABEL.type_b_cooperative}
                  {d?.cooperativeName ? ` : ${d.cooperativeName}` : ''}
                </p>
              ) : (
              <>
              <div className="space-y-2">
                {VOIES.map((voie) => {
                  const choisie = v.declarationType === voie.id
                  return (
                    <button
                      key={voie.id}
                      type="button"
                      onClick={() => setBrouillon({ ...v, declarationType: voie.id })}
                      aria-pressed={choisie}
                      className={`w-full rounded-2xl p-4 text-left transition-colors ${
                        choisie
                          ? 'border border-amber/40 bg-amber-soft'
                          : 'border border-[rgba(31,42,55,0.08)] bg-paper hover:border-amber/40'
                      }`}
                    >
                      <p className="flex items-center gap-2 text-sm font-semibold text-navy">
                        <FileCheck2 className="h-4 w-4 text-terra" aria-hidden />
                        {voie.titre}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-mid">
                        {voie.quoi}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                        {voie.pour}
                      </p>
                    </button>
                  )
                })}
              </div>

              <label className="mt-3 block">
                <span className="mb-1 block text-[11px] text-ink-soft">
                  Numéro de déclaration NOVA
                </span>
                <input
                  value={v.novaCode ?? ''}
                  onChange={(e) => setBrouillon({ ...v, novaCode: e.target.value })}
                  placeholder="SAP123456789"
                  className="input-base py-2"
                />
              </label>
              {enCoop && (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-cream-soft px-3 py-2 text-xs leading-relaxed text-ink-mid">
                  <FileCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>
                    Déposez aussi votre récépissé de déclaration dans{' '}
                    <Link href="/espace-chef/dossier" className="font-semibold text-navy underline underline-offset-2">
                      Mes documents
                    </Link>
                    . L’équipe le vérifie, puis votre dossier passe à votre propre déclaration.
                  </span>
                </p>
              )}
              </>
              )}

              <label className="mt-3 flex cursor-pointer items-start gap-3 border-t border-[rgba(31,42,55,0.08)] pt-3">
                <input
                  type="checkbox"
                  checked={v.acceptsCesu ?? false}
                  onChange={(e) => setBrouillon({ ...v, acceptsCesu: e.target.checked })}
                  className="mt-1"
                />
                <span>
                  <span className="text-sm font-semibold text-navy">
                    J’accepte les titres CESU préfinancés
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                    Le badge « CESU accepté » apparaît alors sur votre vitrine,
                    une fois votre mandat de prélèvement signé. Vos clients
                    paient Lab’s Food, qui vous reverse votre part.
                  </span>
                </span>
              </label>

              {v.acceptsCesu && (
                <p className="mt-3 ml-7 flex items-start gap-2 rounded-xl border border-[rgba(154,91,0,0.25)] bg-[rgba(243,156,18,0.08)] px-3 py-2 text-xs leading-relaxed text-[#9A5B00]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>
                    En activant les CESU, vous acceptez {fraisCesu} de
                    traitement et d’encaissement des CESU, calculés sur votre
                    part après commission. Votre client ne paie jamais plus cher.
                  </span>
                </p>
              )}

              <div className="mt-4 flex gap-2">
                <button
                  onClick={enregistrer}
                  disabled={save.isPending}
                  className="btn btn-primary flex-1 justify-center text-xs"
                >
                  {save.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  )}
                  Enregistrer
                </button>
                <button
                  onClick={() => setBrouillon(null)}
                  className="btn btn-outline text-xs"
                >
                  Annuler
                </button>
              </div>
            </>
          ) : (
            <>
              {enCoop ? (
                <>
                  <p className="flex items-center gap-1 text-sm font-semibold text-navy">
                    {SAP_LABEL.type_b_cooperative}
                    {d?.cooperativeName ? ` : ${d.cooperativeName}` : ''}
                    <InfoPopover label="Que veut dire « couvert par votre coopérative » ?">
                      Votre coopérative justifie votre déclaration SAP. Si vous obtenez la vôtre,
                      cliquez sur « J’ai reçu ma propre déclaration ».
                    </InfoPopover>
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
                    Votre attestation de coopérative est dans votre dossier. Lab’s Food facture
                    vos clients et vous verse le prix net, comme pour tous les batch cookers.
                  </p>
                  <button onClick={() => ouvrir(true)} className="btn btn-outline mt-3 text-xs">
                    J’ai reçu ma propre déclaration
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-navy">
                    {d?.declarationType === 'type_a_nova'
                      ? SAP_LABEL.type_a_nova
                      : 'Déclaration NOVA à renseigner'}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
                    {d?.declarationType === 'type_a_nova' && d.novaCode
                      ? `Numéro NOVA : ${d.novaCode}`
                      : 'Renseignez votre numéro NOVA : il sert à vérifier votre dossier.'}
                  </p>
                </>
              )}

              <dl className="mt-4 space-y-2 border-t border-[rgba(31,42,55,0.08)] pt-4 text-[13px]">
                <Ligne
                  label="Titres CESU préfinancés"
                  value={d?.acceptsCesu ? 'Acceptés' : 'Non acceptés'}
                />
                <Ligne
                  label="Avance immédiate URSSAF"
                  value={statutLabel(d?.urssafTiersPrestationStatus)}
                />
              </dl>

              <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-ink-soft">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Les titres CESU sont encaissés par Lab’s Food, qui vous reverse
                votre part : vous n’avez pas de démarche CRCESU à faire.
                L’avance immédiate est instruite par l’équipe.
              </p>
            </>
          )}
        </Card>

        {/* ── Où vous êtes payé ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card title="Recevoir mes virements">
            <p className="text-[13px] leading-relaxed text-ink-mid">
              Les prestations réglées par carte transitent par Stripe, qui vous
              verse directement.
            </p>

            {stripe.isPending ? (
              <div className="mt-3 h-16 animate-pulse rounded-2xl bg-cream-soft" />
            ) : stripe.isError ? (
              <p className="mt-3 text-[13px] text-ink-soft">{apiMessage(stripe.error)}</p>
            ) : (
              <>
                <dl className="mt-3 space-y-2 text-[13px]">
                  <Ligne
                    label="Dossier Stripe"
                    value={stripe.data?.detailsSubmitted ? 'Complet' : 'À compléter'}
                  />
                  <Ligne
                    label="Virements"
                    value={stripe.data?.payoutsEnabled ? 'Activés' : 'Pas encore activés'}
                  />
                </dl>

                <StripeVirementsLigne actifs={Boolean(stripe.data?.payoutsEnabled)} />

                {/* Au retour de Stripe : l'état réel du dossier et ce qui manque.
                    Avant tout compte : ce qui attend le batch cooker chez Stripe. */}
                {stripe.data?.onboarding && (
                  <StripeProgress progress={stripe.data.onboarding} expire={lienExpire} />
                )}
                {!stripe.data?.stripeAccountId && <StripeGuide />}

                {/* Empilés, et non côte à côte : `.btn` ne coupe pas ses
                    libellés, il les masque (`nowrap` + `overflow: hidden`).
                    Dans une carte de demi-largeur, deux pilules en capitales
                    espacées se tronquent sans rien dire. */}
                <div className="mt-3 space-y-2">
                  {/* Dossier complet : plus d'inscription, l'API la refuse
                      (STRIPE_ONBOARDING_COMPLETE). Le tableau de bord prend le relais. */}
                  {!stripe.data?.detailsSubmitted && (
                    <button
                      onClick={ouvrirStripe}
                      disabled={lien.isPending}
                      className="btn btn-outline w-full justify-center text-xs"
                    >
                      {lien.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      )}
                      {stripe.data?.stripeAccountId
                        ? 'Reprendre mon dossier Stripe'
                        : 'Lier / créer mon compte Stripe'}
                    </button>
                  )}
                  {stripe.data?.detailsSubmitted && (
                    <button
                      onClick={() =>
                        tableauDeBord.mutate(undefined, {
                          onSuccess: (r) => {
                            if (r?.url) window.location.href = r.url
                            else toast.error('Stripe n’a pas renvoyé de lien')
                          },
                          onError: (e) =>
                            toast.error('Le tableau de bord n’a pas pu s’ouvrir', apiMessage(e)),
                        })
                      }
                      disabled={tableauDeBord.isPending}
                      className="btn btn-outline w-full justify-center text-xs"
                    >
                      {tableauDeBord.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      )}
                      Tableau de bord Stripe
                    </button>
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  Stripe vérifie votre identité et vos coordonnées bancaires.
                  Un souci avec Stripe ? Déposez le RIB de votre entreprise
                  ci-dessous : Lab’s Food pourra vous payer par virement.
                </p>
              </>
            )}
          </Card>

          <Card title="Mandat de prélèvement">
            <p className="text-[13px] leading-relaxed text-ink-mid">
              Sur les prestations réglées en CESU ou par l’avance immédiate,
              l’argent ne passe pas par Lab’s Food : la commission est prélevée
              sur votre compte bancaire, facture à l’appui. Sur une carte, elle
              est retenue au paiement et ce mandat ne sert pas.
            </p>

            {sepa.isPending ? (
              <div className="mt-3 h-16 animate-pulse rounded-2xl bg-cream-soft" />
            ) : sepa.isError ? (
              <p className="mt-3 text-[13px] text-ink-soft">{apiMessage(sepa.error)}</p>
            ) : (
              <>
                <dl className="mt-3 space-y-2 text-[13px]">
                  <Ligne label="Mandat" value={statutLabel(sepa.data?.status)} />
                  {sepa.data?.ibanLast4 && (
                    <Ligne label="Compte" value={`•••• ${sepa.data.ibanLast4}`} />
                  )}
                  {sepa.data?.signedAt && (
                    <Ligne
                      label="Signé le"
                      value={new Date(sepa.data.signedAt).toLocaleDateString('fr-FR')}
                    />
                  )}
                </dl>

                {!mandatActif && (
                  <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-amber-deep">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {sepa.data?.status === 'revoked'
                      ? 'Votre mandat a été révoqué. Tant qu’il n’est pas signé à nouveau, vos clients ne peuvent plus vous régler en CESU ni par l’avance immédiate.'
                      : 'Tant que le mandat n’est pas signé, vos clients ne peuvent pas vous régler en CESU ni par l’avance immédiate.'}
                  </p>
                )}

                <button
                  onClick={signer}
                  disabled={mandat.isPending || confirmer.isPending}
                  className={`btn ${mandatActif ? 'btn-outline' : 'btn-primary'} mt-3 w-full justify-center text-xs`}
                >
                  {mandat.isPending || confirmer.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <CreditCard className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {mandatActif ? 'Changer de compte bancaire' : 'Signer le mandat'}
                </button>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  La signature se fait sur la page sécurisée de Stripe.
                  {mandatActif && (
                    <>
                      {' '}
                      Le mandat signé est rangé dans{' '}
                      <Link href="/espace-chef/dossier" className="font-semibold text-navy underline-offset-2 hover:underline">
                        vos documents
                      </Link>
                      .
                    </>
                  )}
                </p>
              </>
            )}
          </Card>
        </div>

        <RibCard />

        <GroceriesStatementCard />

        <ChefLegalForm />

        <p className="flex items-start gap-2 px-1 text-[12px] leading-relaxed text-ink-soft">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Ces informations ne sortent jamais vers un client. Seul le badge
          <Wallet className="mx-1 inline h-3 w-3 align-[-1px]" aria-hidden />
          « CESU accepté » apparaît sur votre vitrine, et seulement si vous
          acceptez le CESU et que votre mandat est signé.
        </p>
      </div>
    </ChefPage>
  )
}

function Ligne({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold text-navy">{value}</dd>
    </div>
  )
}
