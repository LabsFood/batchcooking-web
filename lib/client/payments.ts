/* Les textes des moyens de paiement. Les montants et les moyens proposés viennent de l'API. */

export type PaymentMethodId = 'card' | 'urssaf' | 'cesu'

export interface PaymentMethodSpec {
  id: PaymentMethodId
  label: string
  /** Une ligne : ce que le client obtient en choisissant ce moyen. */
  tagline: string
  /** Comment l'argent circule, dit simplement. */
  detail: string
  /** Circuit de l'argent : par carte sur le site, ou en dehors (URSSAF, émetteur CESU). */
  circuit: 'platform' | 'direct'
}

export const PAYMENT_METHODS: Record<PaymentMethodId, PaymentMethodSpec> = {
  urssaf: {
    id: 'urssaf',
    label: 'Avance immédiate',
    tagline: 'Rien à régler ici',
    detail:
      'Vous confirmez la prestation, c’est tout. L’URSSAF déduit le crédit d’impôt, prélève le reste sur le compte de votre rattachement et le verse à Lab’s Food, qui paie votre batch cooker. Aucune carte, aucune avance, rien à attendre l’année prochaine.',
    circuit: 'direct',
  },
  card: {
    id: 'card',
    label: 'Carte bancaire',
    tagline: 'Réglé en une fois, crédit d’impôt l’année suivante',
    detail:
      'Vous payez le montant complet aujourd’hui. Votre attestation fiscale annuelle vous ouvre 50 % de crédit d’impôt sur votre déclaration.',
    circuit: 'platform',
  },
  cesu: {
    id: 'cesu',
    label: 'CESU préfinancé',
    tagline: 'Vos titres d’abord, le solde par carte',
    detail:
      'Vous déclarez le montant de titres envoyés à Lab’s Food ; seul le reste passe par la carte. Les titres non utilisés restent valables.',
    circuit: 'direct',
  },
}
