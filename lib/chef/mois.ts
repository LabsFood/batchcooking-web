import type { ChefPayoutLine } from '@/lib/api/chef-money'
import { jourDeParis } from '@/lib/client/jours'
import { sommeDesPrix } from './argent'

/** `AAAA-MM`, à l'heure de Paris. */
export const moisDe = (instant: string | Date) => jourDeParis(instant).slice(0, 7)

/** « décembre ». */
export const nomDuMois = (mois: string) =>
  new Date(`${mois}-15T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' })

export const moisPrecedent = (mois: string) => {
  const [annee, m] = mois.split('-').map(Number)
  return m === 1 ? `${annee - 1}-12` : `${annee}-${String(m - 1).padStart(2, '0')}`
}

/** Ce que les clients ont payé pendant un mois, et ce que le batch cooker en encaisse. */
export function expliquerMois(lignes: ChefPayoutLine[], mois: string) {
  const du = lignes.filter((l) => l.receivedAt && moisDe(l.receivedAt) === mois)
  if (du.length === 0) return null
  return {
    mois,
    // Une prestation réglée en deux fois (CESU puis carte) reste une prestation.
    prestations: new Set(du.map((l) => l.bookingReference ?? l.paymentId)).size,
    prix: sommeDesPrix(
      du.map((l) => ({
        ttcCents: l.amountTtcCents,
        htCents: l.amountHtCents,
        vatCents: l.amountVatCents,
        vatRateBps: l.vatRateBps,
        partCents: l.commissionCents,
        netCents: l.netCents,
      })),
    ),
    fraisCesuCents: du.reduce((n, l) => n + l.cesuFeeCents, 0),
  }
}

export type MoisExplique = NonNullable<ReturnType<typeof expliquerMois>>

/** Ce qui est reçu par Lab’s Food et pas encore viré : combien, et le dernier jour prévu. */
export function enRoute(aRecevoir: ChefPayoutLine[]) {
  const netCents = aRecevoir.reduce((n, l) => n + l.netCents, 0)
  if (netCents <= 0) return null
  const jours = aRecevoir.flatMap((l) => (l.dueBy ? [l.dueBy] : [])).sort()
  return { netCents, dici: jours.at(-1) ?? null, enRetard: aRecevoir.some((l) => l.late) }
}
