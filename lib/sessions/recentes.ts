import { isBookingOpen, type Booking } from '@/lib/api/bookings'
import { estReglee } from '@/components/client/commande/suite'

/**
 * « Mes sessions » reste à jour (MajorD, 27/12) : une session passée depuis plus de
 * 60 jours reste enregistrée mais ne s'affiche plus ; la recherche la retrouve.
 */
export const JOURS_AFFICHES = 60

/** Ce qui demande encore un geste ou une réponse ne disparaît jamais tout seul. */
const enSuspens = (b: Booking) =>
  b.status === 'disputed' ||
  isBookingOpen(b) && b.status !== 'delivered' ||
  (['delivered', 'completed'].includes(b.status) && b.amountTtc > 0 && !estReglee(b))

export const estAncienne = (b: Booking, maintenant = Date.now()) =>
  !enSuspens(b) && new Date(b.startsAt).getTime() < maintenant - JOURS_AFFICHES * 86_400_000
