'use client'

import { CalendarClock, Check, CreditCard, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import {
  useChangePreview,
  useChangeSubscription,
  type ChangeTarget,
  type ChefSubscription,
} from '@/lib/api/chef-subscription'
import { apiMessage } from '@/lib/api/messages'
import { Effet, Effets, Passage, Passages } from './Lignes'
import { euros, jour, lePalier, palierDe, prixDe, taux } from './format'

const PAGE = '/espace-chef/remuneration'

/**
 * La fenêtre d'un changement de palier, vers le haut comme vers le bas. Ce qu'il fait et
 * ce qu'il coûte vient de l'API (`preview`) : l'écran ne calcule que la part de TVA, au
 * taux qu'elle donne.
 */
export function ChangementDialog({
  sub,
  cible,
  onClose,
}: {
  sub: ChefSubscription
  /** `null` : fermée. */
  cible: ChangeTarget | null
  onClose: () => void
}) {
  const toast = useToast()
  const router = useRouter()
  const apercu = useChangePreview(cible)
  const changer = useChangeSubscription()
  const palier = cible && palierDe(sub, cible.tier)
  if (!cible || !palier) return null

  const p = apercu.data
  const nom = palier.tierLabel
  const memePalier = cible.tier === sub.tier
  const engage = cible.plan === 'committed'
  const programme = p?.when === 'scheduled'
  const prix = cible.plan ? prixDe(palier, cible.plan) : 0
  const ht = p ? Math.round((p.dueTodayTtcCents * 10_000) / (10_000 + p.vatRateBps)) : 0

  const titre = !memePalier
    ? `Passer au ${lePalier(nom)} ?`
    : engage
      ? 'Vous engager 12 mois ?'
      : 'Continuer sans engagement ?'
  const action = !p
    ? 'Confirmer'
    : p.when === 'on_payment'
      ? `Payer et passer à ${nom}`
      : programme
        ? memePalier
          ? 'Programmer ce changement'
          : `Programmer le passage à ${nom}`
        : `Passer à ${nom}`

  return (
    <ConfirmDialog
      open
      onClose={() => {
        changer.reset()
        onClose()
      }}
      onConfirm={() =>
        changer.mutate(cible, {
          onSuccess: ({ checkoutUrl }) => {
            if (checkoutUrl) {
              window.location.href = checkoutUrl
              return
            }
            toast.success(programme ? 'Changement programmé' : `Vous êtes au ${lePalier(nom)}`)
            router.push(PAGE)
          },
        })
      }
      pending={changer.isPending}
      disabled={!p}
      error={
        changer.isError
          ? apiMessage(changer.error)
          : apercu.isError
            ? apiMessage(apercu.error)
            : null
      }
      title={titre}
      confirmLabel={action}
      cancelLabel={programme && !memePalier ? `Garder ${sub.tierLabel}` : 'Annuler'}
    >
      <Passages>
        {!memePalier && (
          <Passage
            label="Commission"
            avant={taux(sub.commissionBps)}
            apres={taux(palier.commissionBps)}
          />
        )}
        <Passage
          label="Abonnement TTC / mois"
          avant={euros(sub.subscription?.priceTtcCents ?? 0)}
          apres={euros(prix)}
        />
      </Passages>

      {apercu.isPending && (
        <p role="status" className="flex items-center gap-2 border-t border-[color:var(--line)] pt-4 text-[13px] text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Calcul en cours…
        </p>
      )}

      {p && (
        <Effets>
          {programme && p.at ? (
            <>
              <Effet Icon={CalendarClock}>
                Effet le {jour(p.at)}, à la fin{' '}
                {sub.subscription?.commitmentEndsAt === p.at
                  ? 'de votre engagement'
                  : 'du mois déjà payé'}
                .
              </Effet>
              {!memePalier && (
                <Effet Icon={Check}>
                  D’ici là, vous gardez {sub.tierLabel} et sa commission de{' '}
                  {taux(sub.commissionBps)}.
                </Effet>
              )}
            </>
          ) : (
            <Effet Icon={Check}>Effet immédiat, pour vos prochaines prestations.</Effet>
          )}
          {p.commitmentEndsAt && (
            <Effet Icon={CalendarClock}>
              Nouvel engagement de 12 mois, jusqu’au {jour(p.commitmentEndsAt)}.
            </Effet>
          )}
          {p.when === 'on_payment' && (
            <Effet Icon={CreditCard}>
              {sub.cardLast4
                ? `Carte •••• ${sub.cardLast4}.`
                : 'Vous payez par carte, sur la page sécurisée de Stripe.'}
              {p.creditTtcCents > 0 && ` Le reste de votre mois ${sub.tierLabel} est déduit.`}
            </Effet>
          )}
        </Effets>
      )}

      {p?.when === 'on_payment' && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl bg-cream-soft px-3.5 py-3">
          <p className="text-sm font-semibold text-navy">À payer aujourd’hui</p>
          <p className="text-right tabular-nums">
            <strong className="block text-base text-navy">{euros(p.dueTodayTtcCents)} TTC</strong>
            <span className="block text-xs text-ink-soft">{euros(ht)} HT</span>
            <span className="block text-xs text-ink-soft">
              TVA {taux(p.vatRateBps)} : {euros(p.dueTodayTtcCents - ht)}
            </span>
          </p>
        </div>
      )}
    </ConfirmDialog>
  )
}
