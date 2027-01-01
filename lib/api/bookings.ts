/* ─────────────────────────────────────────────────────────────────────────────
   Les prestations.

   Le 16/10 l'API a séparé les points de vue, et déprécié les six routes
   `/bookings*` sur lesquelles cet écran tournait :

     GET  /bookings/me                    → GET /me/bookings  ou  /chef/bookings
     GET  /bookings/me/bookings/{id}      → GET /me/bookings/{id}
     POST /bookings                       → POST /me/bookings

   C'est mieux ainsi : `/bookings/me` servait le client **et** le batch cooker,
   et il fallait deviner de quel côté on se trouvait. Désormais `/me/bookings`
   est la vue du client, `/chef/bookings` celle du batch cooker — avec ce que
   lui seul doit voir : sa part nette, la commission, les allergies du client.

   Le cycle de vie, qui tient tout le reste :

     pending ──(acceptation du chef)──> confirmed ──> shopping ──> cooking ──> delivered
                                                          │            │
                                     (arrivedAt)──────────┘     completed

   CGV V1 (19/11) : la réservation est une **demande**. Le client choisit son
   moyen, enregistre sa carte (rien n'est prélevé), le batch cooker accepte sous
   48 h, et le prix est prélevé après la session. Les anciennes réservations,
   sans `request`, gardent le modèle « le paiement confirme, créneau tenu 72 h ». Le
   passage à `cooking` est le pointage d'arrivée : il enregistre `arrivedAt`,
   et n'est possible qu'à partir de deux heures avant le début.
   ───────────────────────────────────────────────────────────────────────────── */

export { PHOTO_MIME, checkPhoto, photoMessage } from './photos'
export * from './bookings/types'
export * from './bookings/affichage'
export * from './bookings/client'
export * from './bookings/chef'
export * from './bookings/deplacer'
export * from './bookings/creneaux'
export * from './bookings/missions'
export type { BookingQuery } from './bookings/lecture'
