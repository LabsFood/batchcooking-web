import { useRef } from 'react'

/** Réserver écrit beaucoup d'un coup : on laisse plus de temps qu'à une lecture. */
export const DELAI_RESERVATION_MS = 40_000

/**
 * Le numéro d'envoi d'une réservation (`requestId`).
 *
 * Quand la réponse se perd (réseau lent), la réservation peut être créée sans que l'écran
 * le sache : le deuxième envoi se voyait alors refuser son propre créneau. Le même contenu
 * repart donc avec le même numéro, et l'API rend la réservation déjà créée. Un contenu
 * changé est une autre réservation : il prend un nouveau numéro.
 */
export function useNumeroEnvoi() {
  const dernier = useRef<{ contenu: string; id: string } | null>(null)
  return <T extends object>(body: T): T & { requestId: string } => {
    const contenu = JSON.stringify(body)
    if (dernier.current?.contenu !== contenu) {
      dernier.current = { contenu, id: crypto.randomUUID() }
    }
    return { ...body, requestId: dernier.current.id }
  }
}
