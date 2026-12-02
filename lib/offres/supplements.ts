/* ─────────────────────────────────────────────────────────────────────────────
   Ce que comprend une offre, et ce que coûte une personne ou une portion de plus
   (retour de recette du 29/11).

   Le batch cooker le règle offre par offre ; sans réglage, l'API applique la règle
   de la console. Elle rend `supplements`, ce qui s'applique vraiment : l'écran
   l'affiche et ne calcule aucun prix (`GET /service-offers/{id}/price`).

   Aucun import à l'exécution : le module se vérifie seul, hors de Next.
   ───────────────────────────────────────────────────────────────────────────── */

/** Ce qui s'applique à une offre, tel que l'API le rend. */
export interface OfferSupplements {
  includedPersons: number
  extraPersonCents: number
  /** Portions de chaque plat comprises. `null` : libres, sans supplément. */
  includedPortions: number | null
  /** Une portion de plus, d'un seul plat. */
  extraPortionCents: number
}

/** Ce que saisit le batch cooker. */
export interface SupplementsSaisis {
  includedPersons?: number | null
  extraPersonCents?: number | null
  includedPortions?: number | null
  extraPortionCents?: number | null
}

/** Les bornes de l'API, répétées pour le dire avant l'envoi. */
export const LIMITES_SUPPLEMENTS = {
  personsMax: 20,
  portionsMax: 50,
  priceMaxCents: 100_000,
} as const

const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

/** « 18 € », « 18,50 € » : les centimes seulement quand il y en a. */
const prix = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })

/** « 1 personne », « 3 personnes ». */
export const personnesLabel = (n: number) => `${nombre(n)} personne${n > 1 ? 's' : ''}`

/** « 1 portion », « 2,5 portions ». */
export const portionsLabel = (n: number) => `${nombre(n)} portion${n > 1 ? 's' : ''}`

/** « 2 personnes · 4 portions par plat ». */
export const comprisLabel = (s: OfferSupplements): string =>
  [
    personnesLabel(s.includedPersons),
    s.includedPortions != null ? `${portionsLabel(s.includedPortions)} par plat` : null,
  ]
    .filter(Boolean)
    .join(' · ')

/** « 18 € par personne en plus · 3 € par portion en plus, par plat ». */
export const supplementsLabel = (s: OfferSupplements): string =>
  [
    s.extraPersonCents > 0
      ? `${prix(s.extraPersonCents)} par personne en plus`
      : 'personne en plus offerte',
    s.includedPortions == null
      ? null
      : s.extraPortionCents > 0
        ? `${prix(s.extraPortionCents)} par portion en plus, par plat`
        : 'portion en plus offerte',
  ]
    .filter(Boolean)
    .join(' · ')

/**
 * Les portions de chaque plat qu'apporte une personne payée en plus : la part de
 * chaque personne comprise, arrondie au-dessus. Même règle que l'API.
 */
export const partParPersonne = (portions: number, personnes: number) =>
  Math.ceil(portions / Math.max(1, personnes))

const entier = (n: number | null | undefined, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max

/**
 * Ce qui ferait refuser l'enregistrement, dit avant de l'envoyer. Les prix sont
 * obligatoires, 0 compris : c'est ce que le batch cooker ne pouvait pas dire.
 */
export function erreurSupplements(s: SupplementsSaisis): string | null {
  const { personsMax, portionsMax, priceMaxCents } = LIMITES_SUPPLEMENTS
  if (!entier(s.includedPersons, 1, personsMax)) {
    return `Dites pour combien de personnes est ce prix : de 1 à ${personsMax}.`
  }
  if (!entier(s.extraPersonCents, 0, priceMaxCents)) {
    return 'Indiquez le prix d’une personne en plus, jusqu’à 1 000 € (0 pour l’offrir).'
  }
  if (s.includedPortions == null) return null
  if (!entier(s.includedPortions, 1, portionsMax)) {
    return `Les portions comprises par plat vont de 1 à ${portionsMax}. Laissez vide pour des portions libres.`
  }
  if (!entier(s.extraPortionCents, 0, priceMaxCents)) {
    return 'Indiquez le prix d’une portion en plus, jusqu’à 1 000 € (0 pour l’offrir).'
  }
  return null
}
