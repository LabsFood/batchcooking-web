import type { LastSession, MealPlan } from '@/lib/api/meal-plan'

/* Les phrases du menu de la semaine : un prénom, une date, une fourchette. */

/** « Amina B. » → « Amina ». */
export const prenomDe = (nom: string) => nom.trim().split(/\s+/)[0] || 'votre batch cooker'

/** « d’Amina », « de Karim ». */
export const de = (nom: string) => (/^[aeiouyhàâäéèêëîïôöùûüœæ]/i.test(nom) ? `d’${nom}` : `de ${nom}`)

/** « 28 décembre » pour le lundi `2026-12-28`, « 1er mars » pour un premier. */
export function jourLong(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  const mois = d.toLocaleDateString('fr-FR', { month: 'long' })
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${mois}`
}

/** « 12 à 15 € » : une estimation se lit en euros ronds, elle n'est pas au centime. */
export function fourchette({ lowCents, highCents }: { lowCents: number; highCents: number }) {
  const [bas, haut] = [Math.round(lowCents / 100), Math.round(highCents / 100)]
  return bas === haut ? `${bas} €` : `${bas} à ${haut} €`
}

/** « lait », « arachides et soja ». */
export function enumere(mots: string[]): string {
  const petits = mots.map((m) => m.charAt(0).toLowerCase() + m.slice(1))
  return petits.length < 2
    ? (petits[0] ?? '')
    : `${petits.slice(0, -1).join(', ')} et ${petits[petits.length - 1]}`
}

export const pluriel = (n: number, mot: string, mots = `${mot}s`) => `${n} ${n > 1 ? mots : mot}`

/** L'adresse de la réservation pour ce menu : le batch cooker, l'offre, les plats, les personnes. */
export function adresseReserver(plan: {
  id: string
  persons: number
  chef: { id: string }
  offer: { id: string }
  items: { dish: { id: string } }[]
}): string {
  const q = new URLSearchParams({
    chef: plan.chef.id,
    offer: plan.offer.id,
    meals: plan.items.map((item) => item.dish.id).join(','),
    persons: String(plan.persons),
    plan: plan.id,
  })
  return `/espace-client/reservation?${q}`
}

/** Ce qui empêche encore de valider, dit sur le bouton lui-même. */
export function manque(plan: MealPlan): string | null {
  if (!plan.chef.available) return `${prenomDe(plan.chef.displayName)} n’est plus disponible`
  if (!plan.allergies.declared) return 'Répondez sur vos allergies'
  if (plan.items.some((item) => item.problem)) return 'Remplacez le plat signalé'
  if (plan.missing > 0) return `Choisissez encore ${pluriel(plan.missing, 'plat')}`
  return plan.items.length === 0 ? 'Choisissez vos plats' : null
}

/** Le menu reprend la dernière session : même batch cooker, même formule. */
export const refaitLaDerniere = (plan: MealPlan, derniere: LastSession | null) =>
  derniere?.chef.id === plan.chef.id && derniere.offer.id === plan.offer.id ? derniere : null

/** Une autre formule du même batch cooker : les plats arrivent cochés, la formule se choisit. */
export function adresseAutreFormule(plan: MealPlan): string {
  const adresse = new URL(adresseReserver(plan), 'https://lf')
  adresse.searchParams.delete('offer')
  return `${adresse.pathname}${adresse.search}`
}

/** La demande sur-mesure, avec le menu déjà écrit dedans. */
export function adresseSurMesure(plan: MealPlan): string {
  const q = new URLSearchParams({
    chef: plan.chef.id,
    persons: String(plan.persons),
    meals: String(Math.max(1, plan.items.length)),
    title: 'Mon menu de la semaine',
    brief: `Les plats de mon menu :\n${plan.items.map((item) => `- ${item.dish.name}`).join('\n')}`,
  })
  return `/espace-client/personnalisation?${q}`
}
