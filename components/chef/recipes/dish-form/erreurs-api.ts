import { ApiError } from '@/lib/api/client'

/** Le code d'un refus de l'API (`409 RECIPE_CONFLICT`, `422 INGREDIENT_NOT_LINKED`…), ou null. */
function apiCode(error: unknown, status: number): string | null {
  if (!(error instanceof ApiError) || error.status !== status) return null
  const code = (error.body as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : null
}

/** Session expirée (401) : se reconnecter, puis renvoyer. Corriger la saisie n'y changerait rien. */
export const isSessionLost = (error: unknown) => error instanceof ApiError && error.status === 401

/**
 * Accès refusé (403) : un batch cooker pas encore vérifié, ou suspendu. Ce n'est
 * pas une session (R34) : se reconnecter n'y changerait rien non plus.
 */
export const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403

/** La fiche a changé ailleurs depuis qu'on l'a lue : rien n'a été écrit. */
export const isConflict = (error: unknown) => apiCode(error, 409) === 'RECIPE_CONFLICT'

/**
 * Un échec qui peut passer tout seul : réseau coupé, délai dépassé, serveur en
 * panne (5xx), trop de requêtes. L'enregistrement automatique réessaie. Tout
 * autre 4xx est un refus : le même envoi serait refusé de nouveau.
 */
export const isTransient = (error: unknown) =>
  !(error instanceof ApiError) ||
  error.status === 0 ||
  error.status >= 500 ||
  error.status === 408 ||
  error.status === 429

/** Les délais entre deux essais après un échec passager : 2,5 s, 10 s, puis 30 s au plus. */
export const RETRY_DELAYS = [2500, 10_000, 30_000]

export const AUTOSAVE_DELAY = 2500

/** Les rangs (lignes enregistrées) d'un `422 INGREDIENT_NOT_LINKED`, ou null pour toute autre erreur. */
export function notLinkedLines(error: unknown): number[] | null {
  if (apiCode(error, 422) !== 'INGREDIENT_NOT_LINKED') return null
  const lines = (error as ApiError).body as { lines?: unknown }
  return Array.isArray(lines.lines) ? lines.lines.filter((n): n is number => typeof n === 'number') : []
}
