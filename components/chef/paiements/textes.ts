/**
 * Les textes des moyens de paiement, partagés par la carte récapitulative de la
 * vitrine et les interrupteurs de « Mode de rémunération » : la même info-bulle
 * aux deux endroits (MajorD, 08/12).
 */

/** « 10 % » quand le taux est connu, sinon « des » : la phrase reste juste. */
export function tauxCesu(feeBps: number | undefined) {
  return feeBps != null
    ? `${(feeBps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`
    : null
}

export const AIDE_CARTE =
  'Vos clients paient par carte à Lab’s Food, qui vous verse votre part sur votre compte de versement. Elle reste toujours acceptée : c’est le moyen de secours quand un autre n’est pas possible. Tant que votre compte de versement n’est pas activé, elle n’est pas proposée.'

export const AIDE_AVANCE =
  'L’URSSAF avance au client la moitié du prix (son crédit d’impôt) : il ne paie que l’autre moitié. Le client doit d’abord être inscrit auprès de l’URSSAF, Lab’s Food l’accompagne. Si vous l’acceptez, vous n’avez rien d’autre à faire.'

export function aideCesu(taux: string | null) {
  return `Vos clients paient leurs titres CESU à Lab’s Food, qui vous reverse votre part. ${
    taux ? `Des frais de traitement de ${taux}` : 'Des frais de traitement'
  } s’appliquent sur votre part après commission, uniquement sur la partie payée en CESU. Le client ne paie jamais plus cher.`
}

export function sousTitreCesu(taux: string | null) {
  return `${taux ? `${taux} de frais` : 'Des frais'} sur votre part, seulement sur ce qui est payé en CESU`
}

export const AIDE_MONACO =
  'Pour une prestation à Monaco, seule la carte bancaire est proposée, sauf si le client a déclaré être fiscalement rattaché à la France : il a alors les trois moyens.'
