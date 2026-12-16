'use client'

import Link from 'next/link'

import { InfoPopover } from '@/components/shared/InfoPopover'
import { euros, usePricingRules } from '@/lib/api/bookings'
import type { ContractConsents, ContractGap, ContractTerms } from '@/lib/api/contract'

/* ─────────────────────────────────────────────────────────────────────────────
   Les cases de commande des CGV V1 (art. 5.1) : séparées, jamais cochées
   d'avance, textes tels que l'API les sert (`contractTerms`). Utilisées par la
   réservation, l'acceptation d'un devis et l'écran de paiement.
   ───────────────────────────────────────────────────────────────────────────── */

export type Ticks = Partial<Record<ContractGap, boolean>>

/** Toutes les cases demandées sont cochées. */
export const allTicked = (gaps: ContractGap[], ticks: Ticks) => gaps.every((g) => ticks[g])

/** Le corps `consents` à envoyer. */
export function consentsOf(terms: ContractTerms, ticks: Ticks): ContractConsents {
  return {
    version: terms.version,
    cgv: !!ticks.CGV,
    deboursMandate: !!ticks.DEBOURS_MANDATE,
    earlyExecution: !!ticks.EARLY_EXECUTION,
  }
}

/** Le titre court qui précède chaque accord en présentation `liste`. */
const TITRES: Record<ContractGap, string> = {
  CGV: 'Conditions générales de vente.',
  DEBOURS_MANDATE: 'Mandat de débours.',
  EARLY_EXECUTION: 'Début avant la fin du délai de rétractation.',
}

export function ContractBoxes({
  terms,
  gaps,
  ticks,
  onChange,
  missing = [],
  presentation = 'cases',
}: {
  terms: ContractTerms
  gaps: ContractGap[]
  ticks: Ticks
  onChange: (ticks: Ticks) => void
  /** Les cases qu'un refus de l'API a nommées : mises en évidence. */
  missing?: ContractGap[]
  /**
   * `cases` : une case encadrée par accord. `liste` (réservation, 06/12) : des
   * lignes sans cadre, chacune précédée d'un titre court. Le texte légal, lui,
   * reste tel que l'API le sert, dans les deux cas. `sombre` (16/12) : dans le
   * récapitulatif marine de l'écran de règlement, en petit, juste au-dessus du bouton.
   */
  presentation?: 'cases' | 'liste' | 'sombre'
}) {
  // Le mandat dit « dans la limite de mon budget » : le client voit lequel en cochant.
  const budgetCents = usePricingRules().data?.groceries?.budgetMaxCents
  const liste = presentation === 'liste'
  const sombre = presentation === 'sombre'
  const box = (gap: ContractGap, text: React.ReactNode, extra?: React.ReactNode) => {
    const manque = missing.includes(gap) && !ticks[gap]
    return (
      <label
        key={gap}
        className={
          sombre
            ? `flex cursor-pointer gap-2.5 rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed text-white/85 ${
                manque ? 'border-red-400' : 'border-white/15 bg-white/[0.06]'
              }`
            : liste
            ? `flex cursor-pointer gap-3 rounded-xl px-3 py-3 text-[13px] leading-relaxed text-ink-mid transition-colors hover:bg-cream-soft ${
                manque ? 'ring-[1.5px] ring-inset ring-red-600' : ''
              }`
            : `flex cursor-pointer gap-3 rounded-xl border-[1.5px] p-3 text-[13px] leading-relaxed text-ink-mid ${
                manque
                  ? 'border-red-600'
                  : ticks[gap]
                    ? 'border-navy bg-cream-soft'
                    : 'border-[rgba(31,42,55,0.1)]'
              }`
        }
      >
        <input
          type="checkbox"
          className={`shrink-0 ${sombre ? 'accent-amber' : 'accent-navy'} ${liste ? 'mt-0.5 h-[18px] w-[18px]' : 'mt-0.5 h-4 w-4'}`}
          checked={!!ticks[gap]}
          onChange={(e) => onChange({ ...ticks, [gap]: e.target.checked })}
        />
        <span>
          {liste && <strong className="font-semibold text-navy">{TITRES[gap]} </strong>}
          {text} {extra}
        </span>
      </label>
    )
  }

  return (
    <div className={liste ? 'space-y-1' : 'space-y-2'}>
      {gaps.includes('CGV') &&
        box(
          'CGV',
          <>
            {terms.cgvText}{' '}
            <Link
              href="/cgv"
              target="_blank"
              className={`font-semibold underline underline-offset-2 ${sombre ? 'text-white' : 'text-navy'}`}
            >
              Lire les CGV
            </Link>
          </>,
        )}
      {gaps.includes('DEBOURS_MANDATE') &&
        box(
          'DEBOURS_MANDATE',
          <>
            {terms.deboursMandateText}
            {/* Un plafond, pas un prix (06/12) : le montant seul faisait fuir. */}
            {budgetCents ? (
              <span className={`mt-1 block ${sombre ? 'text-white' : 'text-navy'}`}>
                Vos courses, jusqu’à <strong>{euros(budgetCents)} maximum</strong>, ne sont jamais
                prélevées aujourd’hui : vous ne payez que le montant exact de vos tickets.
              </span>
            ) : null}
          </>,
          <InfoPopover
            label="Pourquoi un mandat ?"
            className={sombre ? 'text-white/60 hover:text-white' : undefined}
          >
            Votre batch cooker achète vos courses en votre nom. Elles vous sont
            refacturées au centime près, sur présentation des tickets, sans marge ni
            frais. Vous pouvez révoquer ce mandat gratuitement jusqu’à 48 heures avant
            votre session.
          </InfoPopover>,
        )}
      {gaps.includes('EARLY_EXECUTION') &&
        box(
          'EARLY_EXECUTION',
          terms.earlyExecutionText,
          <InfoPopover
            label="Que se passe-t-il si je me rétracte ?"
            className={sombre ? 'text-white/60 hover:text-white' : undefined}
          >
            {terms.earlyExecutionHelp ? `${terms.earlyExecutionHelp} ` : ''}
            Votre séance commence pendant votre délai de rétractation de 14 jours.
            Si vous vous rétractez une fois les courses faites, 20 % du prix restent
            dus, et les produits achetés vous sont remis.
            {terms.earlyExecutionHelp
              ? ''
              : ' Une fois la prestation entièrement réalisée, la rétractation n’est plus possible.'}
          </InfoPopover>,
        )}
    </div>
  )
}
