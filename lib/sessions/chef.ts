import { isBookingOpen, type Booking } from '@/lib/api/bookings'

/* Ce qui attend une réponse du batch cooker : la page Prestations et la pastille du menu
   comptent avec les mêmes règles. */

/** Une demande (CGV V1) que le batch cooker doit accepter ou refuser sous 48 h. */
export const aAccepter = (m: Booking) => m.status === 'pending' && m.request?.state === 'awaiting_chef'

/** Un report proposé par le client attend la réponse du batch cooker. */
export const reportARepondre = (m: Booking) =>
  m.reschedule?.status === 'pending' && m.reschedule.proposedBy === 'client' && isBookingOpen(m)

/** La pastille de « Prestations » : les réponses attendues, pas les étapes à pointer. */
export const reponseAttendue = (m: Booking) => aAccepter(m) || reportARepondre(m)
