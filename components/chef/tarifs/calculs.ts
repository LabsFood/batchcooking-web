import { afterTaxFromClientPrice, type PricingRules } from '@/lib/api/bookings'
import type { ServiceOfferInput } from '@/lib/api/service-offers'

/* Les montants d'une offre, tels que l'écran « Mes tarifs » les montre. La
   commission porte sur tout ce que paie le client, forfait courses compris
   (recettes lot 6) : le net se calcule sur le total, pas sur la session seule. */

/** Ce qui reste au batch cooker sur un montant client, commission déduite. */
export const netApresCommission = (cents: number, rules: PricingRules) =>
  Math.round((cents * (10000 - rules.commissionBps)) / 10000)

/** Le forfait courses facturé : rien si le batch cooker ne les fait pas. */
export const forfaitCourses = (o: Pick<ServiceOfferInput, 'shoppingIncluded' | 'shoppingFeeCents'>) =>
  o.shoppingIncluded ? (o.shoppingFeeCents ?? 0) : 0

/** Les trois chiffres d'une offre : ce que paie le client, après crédit, le net. */
export function montantsOffre(
  o: Pick<ServiceOfferInput, 'priceCents' | 'shoppingIncluded' | 'shoppingFeeCents'>,
  rules: PricingRules | undefined,
) {
  const courses = forfaitCourses(o)
  const total = o.priceCents + courses
  return {
    prestation: o.priceCents,
    courses,
    total,
    apresCredit: rules ? afterTaxFromClientPrice(total, rules) : null,
    commission: rules ? total - netApresCommission(total, rules) : null,
    net: rules ? netApresCommission(total, rules) : null,
  }
}

/** Un taux en points de base, lu en pourcentage français : 1500 → « 15 ». */
export const pourcent = (bps: number) => (bps / 100).toLocaleString('fr-FR')
