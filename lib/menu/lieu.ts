/* ─────────────────────────────────────────────────────────────────────────────
   Où le batch cooker est basé, et jusqu'où il se déplace : « Nice · rayon de 30 km »
   (retour de recette du 26/11 : le rayon réglé dans « Ma vitrine » ne se voyait
   pas côté client). Sans ville, un rayon ne dit rien : on n'affiche rien.

   Aucun import : le module se vérifie seul, hors de Next.
   ───────────────────────────────────────────────────────────────────────────── */

export function lieuDuChef(chef: {
  city: string | null
  serviceRadiusKm?: number | null
}): string | null {
  const ville = chef.city?.trim()
  if (!ville) return null
  return chef.serviceRadiusKm && chef.serviceRadiusKm > 0
    ? `${ville} · rayon de ${chef.serviceRadiusKm} km`
    : ville
}

interface Zone {
  regionLabel: string
  scope: 'region' | 'cities'
  cities: { name: string }[]
}

/**
 * Ses autres zones, pour une carte (retour du 03/12) : les premières villes, le
 * nombre de celles qui suivent, et les régions entières. Sa ville d'attache est
 * déjà dite au-dessus : elle n'est pas répétée.
 */
export function autresZones(
  zones: readonly Zone[],
  ville: string | null | undefined,
  max = 3,
): { villes: string[]; reste: number; regions: string[] } {
  const base = ville?.trim().toLocaleLowerCase('fr')
  const villes = [
    ...new Set(
      zones
        .filter((z) => z.scope === 'cities')
        .flatMap((z) => z.cities.map((v) => v.name))
        .filter((nom) => nom.trim().toLocaleLowerCase('fr') !== base),
    ),
  ]
  // Une région sans ville précisée vaut pour toute la région.
  const regions = zones
    .filter((z) => z.scope === 'region' || z.cities.length === 0)
    .map((z) => z.regionLabel)
  return { villes: villes.slice(0, max), reste: Math.max(0, villes.length - max), regions }
}
