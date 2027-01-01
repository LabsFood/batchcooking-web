'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Layers2, Loader2, PauseCircle } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import {
  useCancelScheduledChange,
  useChefSubscription,
  useConfirmSubscriptionPayment,
  usePayUnpaidMonth,
  type ChefSubscription,
} from '@/lib/api/chef-subscription'
import { apiMessage } from '@/lib/api/messages'
import { RepriseDialog } from './PauseDialogs'
import { euros, jour, lePalier, nomPalier, palierDe, taux } from './format'

/* ─────────────────────────────────────────────────────────────────────────────
   La carte « Mon palier », en tête de Mode de rémunération (MajorD, 22/12) :
   le palier, sa commission sur les clients de la vitrine et l'abonnement choisi,
   rien d'autre. Changer et résilier ont leur page.
   ───────────────────────────────────────────────────────────────────────────── */

export default function MonPalier() {
  const abonnement = useChefSubscription()
  useRetourDePaiement()

  return (
    <section className="card-shell rounded-2xl p-5 lg:p-6">
      <h2 className="mb-4 flex items-center gap-1.5 font-display text-lg font-bold text-navy">
        Mon palier
        <InfoPopover label="À quoi sert le palier ?">
          Il fixe la commission de vos prochaines prestations et le prix de votre abonnement.
        </InfoPopover>
      </h2>
      {abonnement.isPending ? (
        <SkeletonGroup>
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="mt-4 h-12 rounded-xl" />
          <Skeleton className="mt-3 h-12 rounded-xl" />
        </SkeletonGroup>
      ) : abonnement.isLoadingError ? (
        <div>
          <p role="alert" className="text-[13px] text-ink-mid">
            Votre palier n’a pas pu s’afficher.
          </p>
          <button onClick={() => abonnement.refetch()} className="btn btn-outline mt-3 text-xs">
            Réessayer
          </button>
        </div>
      ) : abonnement.data.pausedAt ? (
        <EnPause sub={abonnement.data} depuis={abonnement.data.pausedAt} />
      ) : (
        <EnCours sub={abonnement.data} />
      )}
    </section>
  )
}

function EnCours({ sub }: { sub: ChefSubscription }) {
  const ab = sub.subscription
  const pilote = palierDe(sub, 'tier_1')
  const resiliable = sub.canChange && ab && sub.scheduled?.tier !== 'tier_1'

  return (
    <>
      <Entete Icon={Layers2} nom={nomPalier(sub.tierLabel)} />
      <Ligne nom="Commission" detail="Sur le prix HT de la prestation">
        {taux(sub.commissionBps)}
      </Ligne>
      {sub.welcome && (
        <p className="mb-3 rounded-xl bg-mint px-3 py-2 text-[13px] leading-relaxed text-mint-ink">
          Offre de bienvenue jusqu’au {jour(sub.welcome.until)}. Ensuite, la commission du{' '}
          {lePalier(sub.tierLabel)} est de {taux(sub.welcome.nextCommissionBps)}.
        </p>
      )}
      {ab ? (
        <Ligne
          nom={ab.plan === 'committed' ? 'Abonnement avec engagement' : 'Abonnement sans engagement'}
          detail={
            ab.plan === 'monthly'
              ? 'Au mois'
              : ab.commitmentEndsAt
                ? `Jusqu’au ${jour(ab.commitmentEndsAt)}`
                : ab.billed
                  ? 'Engagement terminé, au mois'
                  : '12 mois'
          }
        >
          {euros(ab.priceTtcCents)}{' '}
          <span className="text-xs font-semibold text-ink-soft">TTC / mois</span>
        </Ligne>
      ) : (
        sub.gridActive &&
        sub.tier === 'tier_1' &&
        pilote && (
          <Ligne nom="Abonnement" detail="Aucune mensualité, sans engagement">
            {euros(0)}
          </Ligne>
        )
      )}
      {ab && !ab.billed && (
        <p className="mt-1 text-xs text-ink-soft">
          Aucun abonnement n’est prélevé pour l’instant.
        </p>
      )}

      {sub.unpaid && <MoisImpaye montant={sub.unpaid.amountTtcCents} />}
      {sub.scheduled && <ChangementPrevu sub={sub} />}

      {sub.canChange && (
        <Link
          href="/espace-chef/remuneration/palier"
          className="btn btn-outline mt-4 w-full justify-center text-xs"
        >
          Changer de palier
        </Link>
      )}
      {resiliable && (
        <p className="mt-2 text-center">
          <Link
            href="/espace-chef/remuneration/resilier"
            className="inline-flex min-h-10 items-center text-sm font-semibold text-red-700 underline underline-offset-2 hover:text-red-800"
          >
            Résilier mon abonnement
          </Link>
        </p>
      )}
    </>
  )
}

function EnPause({ sub, depuis }: { sub: ChefSubscription; depuis: string }) {
  const [reprise, setReprise] = useState(false)
  return (
    <>
      <Entete
        Icon={PauseCircle}
        nom="Activité en pause"
        detail={`${nomPalier(sub.tierLabel)}, depuis le ${jour(depuis)}`}
        eteint
      />
      <Ligne nom="Abonnement" detail="Rien n’est prélevé pendant la pause">
        {euros(0)}
      </Ligne>
      <button
        type="button"
        onClick={() => setReprise(true)}
        className="btn btn-primary mt-1 w-full justify-center text-xs"
      >
        Reprendre mon activité
      </button>
      <RepriseDialog sub={sub} open={reprise} onClose={() => setReprise(false)} />
    </>
  )
}

function ChangementPrevu({ sub }: { sub: ChefSubscription }) {
  const toast = useToast()
  const annuler = useCancelScheduledChange()
  const prevu = sub.scheduled!
  return (
    <p className="mt-2 rounded-xl bg-[var(--warn-soft)] px-3 py-2.5 text-[13px] leading-relaxed text-[color:var(--warn-ink)]">
      {prevu.tier !== sub.tier
        ? `Passage au ${lePalier(prevu.tierLabel)} le ${jour(prevu.at)}.`
        : prevu.plan === 'committed'
          ? `Engagement de 12 mois à partir du ${jour(prevu.at)}.`
          : `Abonnement sans engagement à partir du ${jour(prevu.at)}.`}{' '}
      <button
        type="button"
        disabled={annuler.isPending}
        onClick={() =>
          annuler.mutate(undefined, {
            onSuccess: () => toast.success('Changement annulé', `Vous gardez ${sub.tierLabel}.`),
            onError: (e) => toast.error('Le changement n’a pas été annulé', apiMessage(e)),
          })
        }
        className="hit relative font-semibold underline underline-offset-2 disabled:opacity-60"
      >
        Annuler ce changement
      </button>
    </p>
  )
}

/** Un mois que la banque a refusé : il se règle sur la page Stripe, avec une autre carte au besoin. */
function MoisImpaye({ montant }: { montant: number }) {
  const toast = useToast()
  const payer = usePayUnpaidMonth()
  return (
    <div
      role="alert"
      className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-[var(--bad-soft)] px-3 py-2.5 text-[13px] leading-relaxed text-[color:var(--bad-ink)]"
    >
      <p className="min-w-0 flex-1 basis-48">
        Votre banque a refusé le dernier mois : {euros(montant)} TTC à régler.
      </p>
      <button
        type="button"
        disabled={payer.isPending}
        onClick={() =>
          payer.mutate(undefined, {
            onSuccess: ({ url }) => {
              window.location.href = url
            },
            onError: (e) => toast.error('Le paiement n’a pas pu s’ouvrir', apiMessage(e)),
          })
        }
        className="btn btn-outline text-xs"
      >
        {payer.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
        Régler ce mois
      </button>
    </div>
  )
}

function Entete({
  Icon,
  nom,
  detail,
  eteint = false,
}: {
  Icon: typeof Layers2
  nom: string
  detail?: string
  eteint?: boolean
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          eteint ? 'bg-cream-deep text-ink-mid' : 'bg-amber-soft text-amber-ink'
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold leading-tight text-navy">{nom}</p>
        {detail && <p className="text-xs text-ink-soft">{detail}</p>}
      </div>
    </div>
  )
}

function Ligne({ nom, detail, children }: { nom: string; detail: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-[color:var(--line)] py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-navy">{nom}</p>
        <p className="mt-0.5 text-xs text-ink-soft">{detail}</p>
      </div>
      <p className="shrink-0 whitespace-nowrap text-lg font-bold tabular-nums text-navy">
        {children}
      </p>
    </div>
  )
}

/**
 * De retour de la page Stripe (`?abonnement=paye&session_id=…`). Le webhook enregistre
 * aussi le paiement : confirmer ici évite d'attendre qu'il arrive.
 */
function useRetourDePaiement() {
  const retour = useSearchParams()
  const router = useRouter()
  const toast = useToast()
  const confirmer = useConfirmSubscriptionPayment()
  const traite = useRef(false)

  useEffect(() => {
    const issue = retour.get('abonnement')
    if (!issue || traite.current) return
    traite.current = true
    const sessionId = retour.get('session_id')
    router.replace('/espace-chef/remuneration', { scroll: false })
    if (issue !== 'paye' || !sessionId) {
      toast.info('Paiement non effectué', 'Votre palier n’a pas changé.')
      return
    }
    confirmer.mutate(sessionId, {
      onSuccess: ({ paid, subscription }) =>
        paid
          ? toast.success('Paiement reçu', `Vous êtes au ${lePalier(subscription.tierLabel)}.`)
          : toast.info('Paiement en cours', 'Votre palier se met à jour dès qu’il est confirmé.'),
      onError: (e) => toast.error('Le paiement n’a pas pu être confirmé', apiMessage(e)),
    })
  }, [retour, router, toast, confirmer])
}
