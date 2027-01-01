'use client'

import { useState } from 'react'
import type {
  ChangeTarget,
  ChefSubscription,
  Plan,
  TierPrice,
} from '@/lib/api/chef-subscription'
import { cn } from '@/lib/utils'
import { euros, prixDe, taux } from './format'

const PLANS: { id: Plan; label: string }[] = [
  { id: 'committed', label: 'Engagé 12 mois' },
  { id: 'monthly', label: 'Sans engagement' },
]

/** Les trois paliers et leur prix, avec ou sans engagement. */
export default function ChoixPalier({
  sub,
  onChoisir,
}: {
  sub: ChefSubscription
  onChoisir: (cible: ChangeTarget) => void
}) {
  const [plan, setPlan] = useState<Plan>(sub.subscription?.plan ?? 'committed')
  const rang = sub.tiers.findIndex((t) => t.tier === sub.tier)

  return (
    <>
      <div
        role="group"
        aria-label="Engagement"
        className="mb-4 flex max-w-md rounded-full border border-[color:var(--line-strong)] bg-paper p-1 text-sm font-semibold"
      >
        {PLANS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={plan === p.id}
            onClick={() => setPlan(p.id)}
            className={cn(
              'min-h-10 flex-1 whitespace-nowrap rounded-full px-4 text-center transition-colors',
              plan === p.id ? 'bg-navy text-white' : 'text-ink-mid hover:text-navy',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {sub.tiers.map((t, i) => (
          <Palier
            key={t.tier}
            palier={t}
            plan={plan}
            sub={sub}
            monte={i > rang}
            onChoisir={onChoisir}
          />
        ))}
      </div>
    </>
  )
}

function Palier({
  palier,
  plan,
  sub,
  monte,
  onChoisir,
}: {
  palier: TierPrice
  plan: Plan
  sub: ChefSubscription
  monte: boolean
  onChoisir: (cible: ChangeTarget) => void
}) {
  const gratuit = palier.tier === 'tier_1'
  const actuel = palier.tier === sub.tier
  // Garder son palier mais changer de formule : seulement sur un abonnement payé.
  const autreFormule =
    actuel && !gratuit && !!sub.subscription?.billed && sub.subscription.plan !== plan
  // Son propre prix a été figé à l'abonnement : la grille a pu changer depuis.
  const prix =
    actuel && sub.subscription?.plan === plan
      ? sub.subscription.priceTtcCents
      : gratuit
        ? 0
        : prixDe(palier, plan)
  const cible: ChangeTarget = gratuit ? { tier: palier.tier } : { tier: palier.tier, plan }

  return (
    <section
      className={cn(
        'flex flex-col rounded-2xl border bg-paper p-5',
        actuel ? 'border-amber' : 'border-[color:var(--line-strong)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-navy">{palier.tierLabel}</h2>
        {actuel && (
          <span className="rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber-ink">
            Votre palier
          </span>
        )}
      </div>
      <p className="mt-1 text-xl font-bold tabular-nums text-navy">
        {euros(prix)}{' '}
        <span className="text-xs font-semibold text-ink-soft">
          {gratuit ? 'par mois' : 'TTC / mois'}
        </span>
      </p>
      <p className="mb-3 mt-1 text-sm text-ink-mid">
        Commission <strong className="text-navy">{taux(palier.commissionBps)}</strong>
      </p>
      {actuel && !autreFormule ? (
        <p className="mt-auto flex min-h-10 items-center justify-center text-sm text-ink-soft">
          Palier actuel
        </p>
      ) : (
        <button
          type="button"
          onClick={() => onChoisir(cible)}
          className={cn(
            'btn mt-auto w-full justify-center text-xs',
            monte ? 'btn-primary' : 'btn-outline',
          )}
        >
          {autreFormule
            ? plan === 'committed'
              ? 'M’engager 12 mois'
              : 'Passer sans engagement'
            : `Passer à ${palier.tierLabel}`}
        </button>
      )}
    </section>
  )
}
