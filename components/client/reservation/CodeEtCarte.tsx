'use client'

import { useId, useState } from 'react'
import { Gift, Tag, X, type LucideIcon } from 'lucide-react'
import { pourcent, type Reduction } from '@/lib/api/codes'
import { offerEuros } from '@/lib/api/service-offers'
import type { CodesResa } from './codes-resa'

/**
 * « Code promo ou carte cadeau », à l'étape du paiement (maquettes validées le 23/12).
 * Un seul champ pour les deux : la forme du code dit ce que c'est. Sans champ (tout est
 * éteint dans la console), il reste la réduction déjà gagnée.
 */
export function CodeEtCarte({ codes }: { codes: CodesResa }) {
  const [code, setCode] = useState('')
  const champ = useId()
  const { prix, saisie, aRemettre } = codes
  const message = saisie.bloque
    ? 'Trop d’essais. Réessayez dans 15 minutes, ou écrivez-nous depuis la messagerie.'
    : saisie.erreur

  return (
    <div>
      {codes.champ && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            saisie.appliquer(code, () => setCode(''))
          }}
        >
          <label htmlFor={champ} className="sr-only">
            {codes.champ}
          </label>
          <input
            id={champ}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase())
              saisie.effacerErreur()
            }}
            placeholder="Saisir un code"
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={saisie.bloque}
            aria-invalid={!!saisie.erreur}
            aria-describedby={message ? `${champ}-message` : undefined}
            className={`min-h-11 min-w-0 flex-1 rounded-xl border-[1.5px] bg-paper px-3.5 text-sm text-navy placeholder:text-ink-soft disabled:bg-cream-soft ${
              saisie.erreur ? 'border-red-600' : 'border-[var(--line-strong)]'
            }`}
          />
          <button
            type="submit"
            disabled={!code.trim() || saisie.enCours || saisie.bloque}
            className="btn btn-outline disabled:opacity-50"
          >
            {saisie.enCours ? 'Vérification…' : 'Appliquer'}
          </button>
        </form>
      )}
      {message && (
        <p
          id={`${champ}-message`}
          role="alert"
          className={`mt-2 text-[13px] leading-relaxed ${saisie.bloque ? 'text-ink-mid' : 'text-red-700'}`}
        >
          {message}
        </p>
      )}

      {prix && (prix.reduction || prix.giftCards.length > 0) && (
        <ul className="mt-3 space-y-2" aria-live="polite">
          {prix.reduction && (
            <Applique
              Icon={Tag}
              titre={prix.reduction.code ?? 'Votre réduction'}
              detail={detailReduction(prix.reduction)}
              cents={prix.reduction.amountCents}
              retirer={codes.retirerReduction}
            />
          )}
          {prix.giftCards.map((c, i) => (
            <Applique
              key={c.last4}
              Icon={Gift}
              titre={`Carte cadeau •••• ${c.last4}`}
              detail={`${offerEuros(c.usedCents)} utilisés, solde après cette session : ${offerEuros(c.balanceAfterCents)}`}
              cents={c.usedCents}
              // Les cartes se retirent ensemble : leur solde est commun au compte.
              retirer={i === 0 ? codes.retirerCarte : null}
            />
          ))}
        </ul>
      )}

      {(aRemettre.reduction || aRemettre.carteCents > 0) && (
        <div className="mt-2 flex flex-wrap gap-x-5">
          {aRemettre.reduction && (
            <Lien onClick={aRemettre.reduction}>Utiliser ma réduction</Lien>
          )}
          {aRemettre.carteCents > 0 && (
            <Lien onClick={aRemettre.remettreCarte}>
              Utiliser ma carte cadeau ({offerEuros(aRemettre.carteCents)})
            </Lien>
          )}
        </div>
      )}
    </div>
  )
}

function detailReduction(r: Reduction): string {
  const combien = r.kind === 'percent' ? pourcent(r.value) : offerEuros(r.value)
  if (r.source === 'referral_referee') return `Parrainage : ${combien} sur votre première session`
  if (r.source === 'referral_sponsor') return `Merci d’avoir parrainé : ${combien} sur cette session`
  return `${combien} de réduction`
}

function Applique({
  Icon,
  titre,
  detail,
  cents,
  retirer,
}: {
  Icon: LucideIcon
  titre: string
  detail: string
  cents: number
  retirer: (() => void) | null
}) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-[#E3F6F1] px-3.5 py-3">
      <Icon className="h-5 w-5 shrink-0 text-mint-ink" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-navy">{titre}</span>
        <span className="block text-xs text-ink-mid">{detail}</span>
      </span>
      <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-mint-ink">
        − {offerEuros(cents)}
      </span>
      {retirer ? (
        <button
          type="button"
          onClick={retirer}
          aria-label={`Retirer : ${titre}`}
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-ink-mid hover:text-navy"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <span className="-mr-2 w-10" aria-hidden />
      )}
    </li>
  )
}

function Lien({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 text-[13px] font-semibold text-navy underline underline-offset-4"
    >
      {children}
    </button>
  )
}
