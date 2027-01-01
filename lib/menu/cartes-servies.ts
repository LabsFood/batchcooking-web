import type { WeekCard } from '@/lib/api/menus'
import type { CarteServie } from '@/components/menu/CartesEnAttente'
import { vitrinePath } from '@/lib/villes'

/** Deux rangées de trois : le reste arrive avec les vraies cartes. */
const CARTES = 6
/** Cinq éléments au plus par carte (docs/ui-ux-guidelines.md, § 3). */
const PLATS = 5

/** Des cartes de l'API, ce que la page montre avant le JavaScript. */
export function cartesServies(cartes: WeekCard[]): CarteServie[] {
  return cartes
    .flatMap((c) => {
      const href = vitrinePath(c.chef)
      if (!href) return []
      const plats = [...new Set(c.dishes.map((d) => d.name))].slice(0, PLATS)
      return [{ nom: c.chef.displayName, href, ville: c.chef.city, plats }]
    })
    .slice(0, CARTES)
}
