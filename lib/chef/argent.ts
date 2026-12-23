/* Le prix d'une prestation, dit comme le lit un batch cooker (MajorD, 22/12) : d'abord
   ce que paie le client, TTC, puis ce que ce prix devient, jusqu'au net encaissé. */

export interface PrixDetaille {
  /** Ce que paie le client. */
  ttcCents: number
  htCents: number
  vatCents: number
  vatRateBps: number
  /** La part de Lab’s Food, hors taxes. */
  partCents: number
  netCents: number
}

/** « 10 % », « 5,5 % ». */
export const tauxDit = (bps: number) =>
  `${(bps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`

const euros = (cents: number, options?: Intl.NumberFormatOptions) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', ...options })

/** « 127,50 € » : les centimes toujours écrits, pour une ligne de calcul. */
export const eurosExacts = (cents: number) => euros(cents)

/** « 165 € », « 127,50 € » : les centimes seulement s'il y en a, pour un prix annoncé. */
export const eurosDits = (cents: number) =>
  euros(cents, cents % 100 === 0 ? { maximumFractionDigits: 0 } : undefined)

/** Une prestation rend son prix, le net et la part : le HT et la TVA s'en déduisent. */
export function prixDetaille(p: {
  amountTtc?: number | null
  priceCents: number
  netCents?: number | null
  commissionCents?: number | null
}): PrixDetaille | null {
  if (p.netCents == null || p.commissionCents == null) return null
  const ttcCents = p.amountTtc ?? p.priceCents
  const htCents = p.netCents + p.commissionCents
  const vatCents = Math.max(0, ttcCents - htCents)
  return {
    ttcCents,
    htCents,
    vatCents,
    // Le taux payé, relu dans les montants (l'arrondi au centime ne le déplace pas).
    vatRateBps: htCents > 0 ? Math.round((vatCents * 1000) / htCents) * 10 : 0,
    partCents: p.commissionCents,
    netCents: p.netCents,
  }
}

/** Plusieurs prestations en une décomposition ; `vatRateBps` à `null` si les taux diffèrent. */
export function sommeDesPrix(
  prix: PrixDetaille[],
): Omit<PrixDetaille, 'vatRateBps'> & { vatRateBps: number | null } {
  const somme = (champ: keyof PrixDetaille) => prix.reduce((n, p) => n + p[champ], 0)
  const taux = new Set(prix.map((p) => p.vatRateBps))
  return {
    ttcCents: somme('ttcCents'),
    htCents: somme('htCents'),
    vatCents: somme('vatCents'),
    vatRateBps: taux.size === 1 ? [...taux][0] : null,
    partCents: somme('partCents'),
    netCents: somme('netCents'),
  }
}

/* ── Un prix que le batch cooker saisit, TTC ── */

export const PRIX_MAX_CENTS = 2_000_000
const NET_MIN_CENTS = 1000

/** « 165 », « 127,50 » en centimes ; `null` si ce n'est pas un prix. */
export function prixSaisi(texte: string): number | null {
  const n = Number(texte.replace(/[\s€]/g, '').replace(',', '.'))
  return texte.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null
}

/**
 * Du prix client au net, comme l'API (`priceFromClient`). Un aperçu : le montant qui
 * fait foi est celui qu'elle rend avec l'offre.
 */
export function apercuDuPrix(
  ttcCents: number,
  regles: { commissionBps: number; taxCreditBps: number; saleVatRateBps?: number },
): PrixDetaille & { apresCreditCents: number } {
  const vatRateBps = regles.saleVatRateBps ?? 0
  const htCents = Math.round((ttcCents * 10_000) / (10_000 + vatRateBps))
  const partCents = Math.round((htCents * regles.commissionBps) / 10_000)
  return {
    ttcCents,
    htCents,
    vatCents: ttcCents - htCents,
    vatRateBps,
    partCents,
    netCents: htCents - partCents,
    apresCreditCents: Math.round((ttcCents * (10_000 - regles.taxCreditBps)) / 10_000),
  }
}

/** Ce qui empêche d'envoyer ce prix, dit comme l'API le refuserait. */
export function refusDuPrix(cents: number | null, apercu: PrixDetaille | null): string | null {
  if (cents == null) return 'Indiquez le prix payé par le client.'
  if (cents > PRIX_MAX_CENTS) return 'Le prix ne peut pas dépasser 20 000 € TTC.'
  if ((apercu?.netCents ?? cents) < NET_MIN_CENTS)
    return 'Ce prix est trop bas : il vous resterait moins de 10 € net.'
  return null
}
