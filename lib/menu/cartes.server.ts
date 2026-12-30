import 'server-only'
import { publicGet } from '@/lib/api/server'
import type { WeekCard } from '@/lib/api/menus'
import type { CarteServie } from '@/components/menu/CartesEnAttente'
import { cartesServies } from './cartes-servies'

/** Les cartes de la semaine en cours, pour le HTML servi. Vide si l'API ne répond pas. */
export async function lireCartes(cityPage?: string): Promise<CarteServie[]> {
  const qs = new URLSearchParams({ limit: '40', ...(cityPage ? { cityPage } : {}) })
  const semaine = await publicGet<{ data: WeekCard[] }>(`/menus/week?${qs}`)
  return cartesServies(semaine?.data ?? [])
}
