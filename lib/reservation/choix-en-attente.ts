/*
 * Le choix fait sur une carte avant de se connecter : batch cooker, formule,
 * plats.
 *
 * Il voyage d'abord dans l'adresse de la réservation (`?chef=&offer=&meals=`),
 * transmise à la connexion. Si une étape la perd encore (Clerk, ou l'app
 * Instagram qui rouvre un onglet), la réservation le retrouve ici au lieu de
 * repartir de zéro : c'est ce qui a manqué à LF-2026-0002 (17/12).
 *
 * Gardé dans l'onglet seulement (`sessionStorage`), une heure au plus, effacé
 * dès qu'il est repris ou que la demande part. Rien de sensible : des
 * identifiants publics. L'API revérifie tout à la création (plats du batch
 * cooker, nombre de la formule, allergies) : un choix modifié à la main est
 * refusé.
 */

const CLE = 'lf:reservation-en-attente'
const DUREE_MS = 60 * 60 * 1000
const PLATS_MAX = 20
const ID = /^[0-9a-f-]{36}$/i

export type ChoixEnAttente = { chef: string; offer: string | null; meals: string[] }

/** Garde le choix au moment d'ouvrir la connexion. Sans batch cooker, rien. */
export function garderChoix(choix: { chef?: string; offer?: string; meals?: string }) {
  if (typeof window === 'undefined' || !choix.chef || !ID.test(choix.chef)) return
  const meals = (choix.meals ?? '').split(',').filter((id) => ID.test(id)).slice(0, PLATS_MAX)
  const offer = choix.offer && ID.test(choix.offer) ? choix.offer : null
  try {
    window.sessionStorage.setItem(
      CLE,
      JSON.stringify({ chef: choix.chef, offer, meals, at: Date.now() }),
    )
  } catch {
    // Navigation privée stricte : l'adresse reste le seul relais.
  }
}

/** Le choix gardé, s'il est récent et bien formé. Ne l'efface pas. */
export function lireChoix(): ChoixEnAttente | null {
  if (typeof window === 'undefined') return null
  try {
    const brut = JSON.parse(window.sessionStorage.getItem(CLE) ?? 'null') as
      | (ChoixEnAttente & { at: number })
      | null
    if (!brut || typeof brut.at !== 'number' || Date.now() - brut.at > DUREE_MS) return null
    if (typeof brut.chef !== 'string' || !ID.test(brut.chef)) return null
    const meals = Array.isArray(brut.meals)
      ? brut.meals.filter((id): id is string => typeof id === 'string' && ID.test(id)).slice(0, PLATS_MAX)
      : []
    const offer = typeof brut.offer === 'string' && ID.test(brut.offer) ? brut.offer : null
    return { chef: brut.chef, offer, meals }
  } catch {
    return null
  }
}

/** Efface le choix gardé. */
export function oublierChoix() {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(CLE)
  } catch {
    // rien à effacer
  }
}

/** L'adresse de la réservation qui porte ce choix. */
export function adresseReservation(choix: ChoixEnAttente): string {
  const q = new URLSearchParams()
  if (choix.meals.length > 0) q.set('meals', choix.meals.join(','))
  q.set('chef', choix.chef)
  if (choix.offer) q.set('offer', choix.offer)
  return `/espace-client/reservation?${q.toString()}`
}
