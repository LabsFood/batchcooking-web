/** Majuscules, sans espace, un seul type de tiret : ce qu'un clavier de téléphone peut ajouter. */
export const codePropre = (saisie: string) =>
  saisie
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')

/** Une carte cadeau se reconnaît à sa forme, avec ou sans tirets. */
export const estCarteCadeau = (saisie: string) => {
  const code = codePropre(saisie)
  return code.startsWith('LF-') || /^LF[A-HJ-NP-Z2-9]{12}$/.test(code)
}

/**
 * Ce que le site propose, un interrupteur par sujet dans la console (MajorD, 30/12).
 * Éteint, le sujet ne se montre pas ; une réduction gagnée ou une carte vendue sert encore.
 */
export interface CodesEnLigne {
  referral: boolean
  promo: boolean
  /** La vente des cartes cadeaux. */
  giftCards: boolean
  /** En vente, ou une carte déjà vendue peut encore servir : son code doit pouvoir se saisir. */
  giftCardsUsable: boolean
}

/** Le nom du champ de saisie à la réservation ; `null` : aucun code à saisir. */
export function titreDuChamp(e: CodesEnLigne | null | undefined): string | null {
  const code = e?.promo ? 'Code promo' : e?.referral ? 'Code de parrainage' : null
  if (!e?.giftCardsUsable) return code
  return code ? `${code} ou carte cadeau` : 'Carte cadeau'
}

/** Le nom de l'onglet du compte client ; `null` : pas d'onglet. */
export function titreDeLOnglet(e: CodesEnLigne | null | undefined): string | null {
  if (e?.giftCardsUsable) return e.referral ? 'Codes et cartes cadeaux' : 'Cartes cadeaux'
  return e?.referral ? 'Parrainage' : null
}
