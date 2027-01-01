import type { ChefSubscription, Plan, Tier, TierPrice } from '@/lib/api/chef-subscription'

/** « Atelier » → « Palier Atelier » ; un nom qui le dit déjà reste tel quel. */
export const nomPalier = (label: string) =>
  /^palier\b/i.test(label) ? label : `Palier ${label}`

/** En milieu de phrase : « au palier Atelier ». */
export const lePalier = (label: string) => nomPalier(label).replace(/^P/, 'p')

export const taux = (bps: number) => `${(bps / 100).toLocaleString('fr-FR')}\u00a0%`

/** Un compte rond sans décimales (« 0 € »), sinon deux (« 29,99 € »). */
export const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })

export const jour = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  })

export const prixDe = (p: TierPrice, plan: Plan) =>
  plan === 'committed' ? p.committedMonthlyTtcCents : p.monthlyTtcCents

export const palierDe = (sub: ChefSubscription, tier: Tier) =>
  sub.tiers.find((t) => t.tier === tier)
