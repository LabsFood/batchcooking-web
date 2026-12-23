'use client'

import { Pencil } from 'lucide-react'
import type { PricingRules } from '@/lib/api/bookings'
import { offerDuration, offerEuros, platsLabel, type ServiceOffer } from '@/lib/api/service-offers'
import { personnesLabel } from '@/lib/offres/supplements'
import { Interrupteur } from './champs'
import { eurosExacts } from '@/lib/chef/argent'
import { montantsOffre } from './calculs'

/** Les colonnes partagées par l'en-tête de la liste et chaque ligne. */
export const COLONNES = 'lg:grid-cols-[minmax(0,1fr)_11rem_9.5rem]'

/**
 * Une offre, sur une ligne : ce qu'elle comprend, ce que le client paie, et deux
 * gestes sans ouvrir le panneau — la mettre en ligne, ou la modifier.
 */
export function OfferRow({
  offre: o,
  rules,
  onToggle,
  onEdit,
  toggling,
}: {
  offre: ServiceOffer
  rules: PricingRules | undefined
  onToggle: () => void
  onEdit: () => void
  toggling: boolean
}) {
  const m = montantsOffre(o, rules)
  const s = o.supplements
  const regleLabsFood = s && o.includedPersons == null && o.extraPersonCents == null

  const faits = [
    o.mealsIncluded != null ? platsLabel(o.mealsIncluded) : 'Nombre de plats à indiquer',
    `Créneau de ${offerDuration(o.durationMinutes)}`,
    s &&
      `${personnesLabel(s.includedPersons)} comprise${s.includedPersons > 1 ? 's' : ''}${
        s.extraPersonCents > 0
          ? `, +${offerEuros(s.extraPersonCents)} par personne`
          : ', personne en plus offerte'
      }${regleLabsFood ? ' (règle Lab’s Food)' : ''}`,
    o.shoppingIncluded
      ? o.shoppingFeeCents > 0
        ? `Courses faites, forfait ${offerEuros(o.shoppingFeeCents)}`
        : 'Courses faites et offertes'
      : 'Sans les courses',
  ].filter(Boolean) as string[]

  return (
    <li
      className={`grid grid-cols-1 items-center gap-x-6 gap-y-3 px-5 py-5 lg:px-6 ${COLONNES} [&+&]:border-t [&+&]:border-[rgba(31,42,55,0.07)]`}
    >
      <div className="min-w-0">
        <p className={`font-display text-lg font-bold leading-snug ${o.active ? 'text-navy' : 'text-ink-soft'}`}>
          {o.name}
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-medium text-ink-mid">
          {faits.map((f) => (
            <li key={f} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={`h-1 w-1 rounded-full ${o.active ? 'bg-amber-deep' : 'bg-[#C9D3DC]'}`}
              />
              {f}
            </li>
          ))}
        </ul>
        {o.description && (
          <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-ink-mid">{o.description}</p>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3 lg:block lg:text-right">
        <span className="text-xs text-ink-soft lg:hidden">Le client paie</span>
        <div>
          <p
            className={`font-display text-[22px] font-bold leading-tight tabular-nums ${o.active ? 'text-navy' : 'text-ink-soft'}`}
          >
            {offerEuros(m.total)} <span className="font-sans text-xs font-semibold">TTC</span>
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-ink-soft">
            {m.apresCredit != null
              ? `${offerEuros(m.apresCredit)} après crédit d’impôt`
              : 'tout compris'}
          </p>
          {m.prix && (
            <p className="text-xs tabular-nums text-ink-mid">
              Vous encaissez {eurosExacts(m.prix.netCents)}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className={`flex items-center gap-2 text-xs font-semibold ${o.active ? 'text-mint-ink' : 'text-ink-soft'}`}>
          <Interrupteur
            on={o.active}
            onChange={onToggle}
            disabled={toggling}
            label={`Proposer « ${o.name} » aux clients`}
          />
          <span aria-hidden>{o.active ? 'En ligne' : 'Hors ligne'}</span>
        </span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Modifier « ${o.name} »`}
          title="Modifier"
          className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[rgba(44,62,80,0.22)] bg-paper text-navy transition-colors hover:border-navy hover:bg-cream-soft"
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </li>
  )
}
