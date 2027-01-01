import { euros, type Booking } from '@/lib/api/bookings'

/**
 * Ce que le client sort vraiment de sa poche, et ce que l'État lui rend (MajorD, 23/12).
 *
 * Le crédit d'impôt de 50 % n'est déduit tout de suite qu'avec l'avance immédiate. Par
 * carte ou en CESU, le client paie tout, et le crédit revient après sa déclaration de
 * revenus : annoncer la moitié ferait croire à un prix qu'il ne paiera pas ce jour-là.
 */
export interface APayer {
  /** Ce que le client paie, maintenant ou après la session. */
  cents: number
  /** Le total dont le crédit immédiat a été retiré ; `null` sans avance immédiate. */
  avantCents: number | null
  /** Le crédit rendu plus tard par les impôts ; `0` avec l'avance immédiate, ou sans crédit. */
  creditPlusTardCents: number
}

export function aPayer({
  resteCents,
  creditCents,
  moyen,
}: {
  /** Le total TTC, moins la carte cadeau. */
  resteCents: number
  creditCents: number
  moyen?: string | null
}): APayer {
  return moyen === 'avance_immediate' && creditCents > 0
    ? { cents: resteCents - creditCents, avantCents: resteCents, creditPlusTardCents: 0 }
    : { cents: resteCents, avantCents: null, creditPlusTardCents: Math.max(0, creditCents) }
}

/** Le même calcul pour une session réservée. Sans moyen choisi, elle se paie en entier. */
export const aPayerSession = (
  b: Pick<
    Booking,
    'amountTtc' | 'priceCents' | 'amountAfterTax' | 'toPayCents' | 'taxCreditCents' | 'request'
  >,
): APayer => {
  const total = b.amountTtc ?? b.priceCents
  return aPayer({
    resteCents: b.toPayCents ?? total,
    creditCents: b.taxCreditCents ?? total - (b.amountAfterTax ?? total),
    moyen: b.request?.paymentMethod,
  })
}

/** Les mêmes montants, prêts pour `Prix` et `PrixLigne`. */
export function prixSession(b: Parameters<typeof aPayerSession>[0]) {
  const { cents, avantCents, creditPlusTardCents } = aPayerSession(b)
  return {
    apresCredit: avantCents != null ? euros(cents) : null,
    total: euros(avantCents ?? cents),
    creditPlusTard: creditPlusTardCents > 0 ? euros(creditPlusTardCents) : null,
  }
}
