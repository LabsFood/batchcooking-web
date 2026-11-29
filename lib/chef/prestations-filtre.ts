import type { Booking, BookingStatus } from '@/lib/api/bookings'
import { plie } from './plats-filtre'

/* ─────────────────────────────────────────────────────────────────────────────
   Retrouver une prestation (retour de recette du 29/11).

   La recherche ignore les accents, la casse et les espaces en trop. Elle cherche
   dans ce que la carte affiche : le client, les plats, la ville, la référence, le
   jour en toutes lettres et le statut. Le texte tapé est cherché tel quel, jamais
   compilé en expression régulière.

   Les pastilles filtrent sur l'étiquette affichée, pas sur le statut de l'API : une
   demande « À accepter » est `pending` comme une prestation « À régler ».
   ───────────────────────────────────────────────────────────────────────────── */

type Prestation = Pick<
  Booking,
  'status' | 'client' | 'city' | 'reference' | 'meals' | 'startsAt'
>

/** Le parcours d'une prestation : l'ordre des pastilles. */
const ORDRE: readonly BookingStatus[] = [
  'pending',
  'confirmed',
  'shopping',
  'cooking',
  'delivered',
  'completed',
  'disputed',
  'cancelled',
]

const jour = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  })

export interface FiltrePrestations {
  recherche: string
  /** Les étiquettes retenues ; aucune : toutes. */
  statuts: readonly string[]
}

export function filtrerPrestations<T extends Prestation>(
  prestations: readonly T[],
  { recherche, statuts }: FiltrePrestations,
  etiquette: (p: T) => string,
): T[] {
  const cherche = plie(recherche)
  return prestations.filter((p) => {
    const label = etiquette(p)
    if (statuts.length > 0 && !statuts.includes(label)) return false
    if (!cherche) return true
    return [
      p.client?.name,
      p.city,
      p.reference,
      label,
      p.startsAt ? jour(p.startsAt) : null,
      ...(p.meals ?? []).map((m) => m.name),
    ].some((texte) => texte && plie(texte).includes(cherche))
  })
}

export interface Pastille {
  label: string
  /** Pour sa couleur : celle de l'étiquette sur la carte. */
  status: BookingStatus
  count: number
}

/** Les étiquettes présentes, avec leur nombre, dans l'ordre du parcours. */
export function etiquettes<T extends Prestation>(
  prestations: readonly T[],
  etiquette: (p: T) => string,
): Pastille[] {
  const vues = new Map<string, Pastille>()
  for (const p of prestations) {
    const label = etiquette(p)
    const deja = vues.get(label)
    if (deja) deja.count += 1
    else vues.set(label, { label, status: p.status, count: 1 })
  }
  return [...vues.values()].sort(
    (a, b) =>
      ORDRE.indexOf(a.status) - ORDRE.indexOf(b.status) ||
      a.label.localeCompare(b.label, 'fr'),
  )
}
