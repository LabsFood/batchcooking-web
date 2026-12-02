/* ─────────────────────────────────────────────────────────────────────────────
   Les alertes allergènes d'une réservation (retour de recette du 29/11).

   On prévient, on ne bloque plus : le client réserve peut-être pour quelqu'un
   d'autre. Il coche « je réserve quand même » sous la liste des plats signalés,
   et l'API garde la date de cet accord plat par plat (`acknowledgedMealIds`).

   L'écran signale tout de suite les conflits qu'il connaît (les 14 allergènes du
   plat et ceux que le client a déclarés). L'API fait foi : son refus ajoute ce
   que l'écran ne voit pas, un plat aux allergènes non vérifiés par exemple.

   Aucun import à l'exécution : le module se vérifie seul, hors de Next.
   ───────────────────────────────────────────────────────────────────────────── */

export interface Alerte {
  mealId: string
  name: string
  /** Codes des allergènes déclarés par le client que ce plat contient. */
  allergens: string[]
  /** Le batch cooker n'a pas (encore) vérifié les allergènes de ce plat. */
  nonVerifie: boolean
}

/** Ce que l'API nomme en refusant : `ALLERGEN_CONFLICT`, `ALLERGENS_UNVERIFIED`. */
export interface RefusAllergenes {
  mealIds?: string[]
  conflicts?: { mealId: string; allergens: string[] }[]
}

/** Les plats choisis à signaler, dans l'ordre du menu. */
export function alertesAllergenes(
  plats: readonly { id: string; name: string; allergens?: string[] | null }[],
  declares: readonly string[],
  refus: RefusAllergenes | null,
): Alerte[] {
  return plats.flatMap((plat) => {
    const connus = (plat.allergens ?? []).filter((a) => declares.includes(a))
    const refuses = refus?.conflicts?.find((c) => c.mealId === plat.id)?.allergens ?? []
    const allergens = [...new Set([...connus, ...refuses])]
    const nonVerifie = refus?.mealIds?.includes(plat.id) ?? false
    if (allergens.length === 0 && !nonVerifie) return []
    return [{ mealId: plat.id, name: plat.name, allergens, nonVerifie }]
  })
}

/** Il reste une alerte que le client n'a pas acceptée : la case vaut pour ce qu'il a lu. */
export const aAccepter = (alertes: readonly Alerte[], acceptes: readonly string[]): boolean =>
  alertes.some((a) => !acceptes.includes(a.mealId))
