/**
 * Le WebSocket de la messagerie est-il ouvert et authentifié ?
 *
 * Tant qu'il l'est, le serveur pousse chaque nouveau message : relire les
 * non-lus chaque minute ne sert à rien. Les lectures périodiques le consultent
 * pour se taire, et reprennent dès qu'il tombe (le socket relance alors une
 * lecture, ce qui réarme leur minuterie).
 */
let live = false

export function isMessagingSocketLive(): boolean {
  return live
}

export function setMessagingSocketLive(value: boolean): void {
  live = value
}
