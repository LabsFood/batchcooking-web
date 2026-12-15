'use client'

import { useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useUpdateMeProfile } from '@/lib/api/me-profile'

/*
 * Monaco (MajorD, 06/12/2026) : à Monaco, la carte bancaire est le seul moyen de
 * paiement, sauf pour un client fiscalement rattaché à la France, qui retrouve le
 * crédit d'impôt, l'avance immédiate et le CESU. La déclaration se fait une fois,
 * sur le compte (`PATCH /me/profile`, `frenchTaxResident`) : à l'inscription, à
 * l'enregistrement d'une adresse en 98000 et dans les paramètres. L'API garde la
 * date et décide des moyens proposés.
 */

export const MONACO_POSTCODE = '98000'
export const isMonaco = (postcode: string | null | undefined) =>
  (postcode ?? '').trim() === MONACO_POSTCODE

/** La case cochée à l'inscription, gardée le temps que le compte existe. */
const PENDING_KEY = 'lf-french-tax-resident'

export function rememberPendingDeclaration(checked: boolean) {
  try {
    if (checked) window.localStorage.setItem(PENDING_KEY, '1')
    else window.localStorage.removeItem(PENDING_KEY)
  } catch {
    // Stockage indisponible (navigation privée) : la case reste dans les paramètres.
  }
}

/**
 * Envoie à l'API la case cochée à l'inscription, une fois la session ouverte.
 * L'inscription passe par le widget Clerk, qui n'a pas de champ pour elle.
 */
export function usePendingTaxDeclaration(enabled: boolean) {
  const { isSignedIn } = useAuth()
  const update = useUpdateMeProfile()
  const { mutate } = update
  useEffect(() => {
    if (!enabled || !isSignedIn) return
    let pending = false
    try {
      pending = window.localStorage.getItem(PENDING_KEY) === '1'
    } catch {
      return
    }
    if (!pending) return
    mutate(
      { frenchTaxResident: true },
      { onSuccess: () => rememberPendingDeclaration(false) },
    )
  }, [enabled, isSignedIn, mutate])
}

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  /** `inscription` : on ne sait pas encore où habite la personne. */
  variant?: 'inscription' | 'adresse'
  disabled?: boolean
  id?: string
}

export default function RattachementFiscal({
  checked,
  onChange,
  variant = 'adresse',
  disabled,
  id = 'rattachement-fiscal',
}: Props) {
  const inscription = variant === 'inscription'
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line-strong)] bg-cream-soft px-4 py-3 text-sm leading-relaxed text-ink"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--navy)]"
      />
      <span>
        {inscription
          ? 'Vous habitez Monaco et vous êtes fiscalement rattaché à la France'
          : 'Je suis fiscalement rattaché à la France'}
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-mid">
          {inscription
            ? 'Cochez si vous déclarez vos revenus en France : vous aurez droit au crédit d’impôt, à l’avance immédiate et au CESU. Sinon, à Monaco, le paiement se fait par carte. À cocher avant de choisir Google.'
            : 'Je déclare mes revenus en France : j’ai droit au crédit d’impôt, à l’avance immédiate et au CESU. Sans cette case, à Monaco, le paiement se fait par carte.'}
        </span>
      </span>
    </label>
  )
}
