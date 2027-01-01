import { ApiError } from '@/lib/api/client'
import { MAX_OFFER_DISHES } from '@/lib/api/quotes'

/** Les refus de l'API que le batch cooker peut comprendre et corriger. */
export const REFUS: Record<string, string> = {
  OFFER_ALREADY_ACTIVE: 'Une offre est déjà en attente pour cette demande. Retirez-la avant d’en envoyer une autre.',
  QUOTE_CLOSED: 'Cette demande est close.',
  QUOTE_NOT_AWAITING_CHEF: 'Cette demande n’attend plus de réponse.',
  DATE_TOO_SOON: 'La date proposée doit être à partir de demain.',
  DATE_TOO_FAR: 'La date proposée doit être dans l’année qui vient.',
  OFFER_NOT_ACTIVE: 'Cette offre n’est plus en attente.',
  OFFER_DISH_INVALID:
    'Un plat ou un menu n’est plus disponible (dépublié, ou plat express retiré). Rechargez la page et choisissez de nouveau.',
  CHEF_NOT_AVAILABLE:
    'Une pièce de votre dossier a expiré, ou votre activité est en pause : votre client ne pourrait pas accepter cette offre. Mettez votre dossier à jour, puis renvoyez-la.',
  NET_TOO_LOW: 'Ce prix est trop bas : il vous resterait moins de 10 € net.',
  OFFER_TOO_MANY_DISHES: `Une offre porte ${MAX_OFFER_DISHES} plats au plus, menus compris.`,
}

export const refusDit = (error: unknown, fallback: string) =>
  error instanceof ApiError && error.status !== 0 && error.status < 500
    ? (REFUS[(error.body as { code?: string } | null)?.code ?? ''] ?? fallback)
    : fallback
