import { afterTaxFromClientPrice, type PricingRules } from '@/lib/api/bookings'
import type { ServiceOfferInput } from '@/lib/api/service-offers'
import { apercuDuPrix } from '@/lib/chef/argent'

/* Les montants d'une offre, tels que l'écran « Mes tarifs » les montre. La TVA et la
   part de Lab’s Food portent sur tout ce que paie le client, forfait courses compris
   (recettes lot 6) : le net se calcule sur le total, pas sur la session seule. */

/** Le forfait courses facturé : rien si le batch cooker ne les fait pas. */
export const forfaitCourses = (o: Pick<ServiceOfferInput, 'shoppingIncluded' | 'shoppingFeeCents'>) =>
  o.shoppingIncluded ? (o.shoppingFeeCents ?? 0) : 0

/** Les trois chiffres d'une offre : ce que paie le client, après crédit, ce que le batch cooker encaisse. */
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
    /** HT, TVA, part de Lab’s Food et net encaissé. */
    prix: rules ? apercuDuPrix(total, rules) : null,
  }
}

/** Un taux en points de base, lu en pourcentage français : 1500 → « 15 ». */
export const pourcent = (bps: number) => (bps / 100).toLocaleString('fr-FR')
