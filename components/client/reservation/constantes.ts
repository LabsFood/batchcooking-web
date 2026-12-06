import { CalendarRange, ChefHat, CreditCard } from 'lucide-react'

/*
 * Trois étapes, plus quatre : la confirmation n'appartient plus à ce tunnel.
 * Le paiement se fait sur l'écran de la commande, qui connaît la carte, le
 * CESU et l'URSSAF — et c'est lui qui annonce le succès.
 */
export const STEPS = [
  { id: 'chef', label: 'Batch cooker', Icon: ChefHat },
  { id: 'infos', label: 'Quand et où', Icon: CalendarRange },
  { id: 'paiement', label: 'Vérifier et réserver', Icon: CreditCard },
] as const

export type StepId = typeof STEPS[number]['id']

/*
 * Le minimum de trois plats a été retiré par Lab's Food le 17/10, et l'API
 * n'en a jamais imposé : `meals` est facultatif, 20 au plus.
 *
 * Le prix ne se calcule plus ici non plus. Il vient de l'offre choisie, et les
 * montants définitifs sont ceux que l'API rend à la création : la commission,
 * le crédit d'impôt et le frais de courses sont son affaire, pas la nôtre.
 */
export const MAX_DISHES = 20

/** Repli quand le batch cooker n'a publié aucun horaire : voir `WhenField`. */
export const SLOTS = ['9h00 – 11h00', '10h30 – 12h30', '14h00 – 16h00', '17h00 – 19h00']
