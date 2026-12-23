/* ─────────────────────────────────────────────────────────────────────────────
   Lire les allergènes d'un plat, et les comparer à ceux du client (cahier du 23/12).

   « Non déclaré » n'est pas « aucun » : un plat dont la liste est vide sans que le
   batch cooker ait dit « aucun » est inconnu, et ne se propose jamais comme sûr.

   L'API fait foi et revérifie chaque plat choisi. Ces règles servent à ne pas
   proposer un plat dangereux, jamais à dire qu'un plat est vérifié.

   Aucun import à l'exécution : le module se vérifie seul, hors de Next.
   ───────────────────────────────────────────────────────────────────────────── */

export interface AllergenesDuPlat {
  allergens: readonly string[]
  allergensNone?: boolean
  /** Hors des quatorze réglementés, avec les mots du batch cooker (le sarrasin). */
  customAllergens?: readonly string[]
}

/** Ce que le client a déclaré : les codes que l'on compare, et ses propres mots. */
export interface AllergiesDeclarees {
  codes: string[]
  mots: string[]
}

/** Même lecture que l'API : sans accent ni majuscule, « oeufs » vaut « Œufs ». */
const plier = (mot: string) =>
  mot.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase().replace(/œ/g, 'oe')

/** Les allergies du client. Un mot libre qui nomme un des quatorze devient son code. */
export function allergiesDeclarees(
  profil: { allergies: readonly string[]; customAllergies?: readonly string[] },
  reglementes: readonly { code: string; label: string }[],
): AllergiesDeclarees {
  const codes = new Set(profil.allergies)
  const mots = new Set<string>()
  for (const mot of profil.customAllergies ?? []) {
    const connu = reglementes.find((a) => plier(a.code) === plier(mot) || plier(a.label) === plier(mot))
    if (connu) codes.add(connu.code)
    else if (mot.trim()) mots.add(mot.trim())
  }
  return { codes: [...codes], mots: [...mots] }
}

/** Rien de listé, et personne n'a dit « aucun » : on ne sait pas. */
export const allergenesInconnus = (plat: AllergenesDuPlat): boolean =>
  !plat.allergensNone && plat.allergens.length === 0 && !plat.customAllergens?.length

/** Ce que ce plat contient et que le client a déclaré : des codes, puis des mots libres. */
export function allergenesEnConflit(plat: AllergenesDuPlat, declarees: AllergiesDeclarees): string[] {
  const mots = declarees.mots.map(plier)
  return [
    ...plat.allergens.filter((code) => declarees.codes.includes(code)),
    ...(plat.customAllergens ?? []).filter((mot) => mots.includes(plier(mot))),
  ]
}

/** Un plat que l'on peut proposer à la place d'un autre : allergènes connus, aucun déclaré. */
export const peutRemplacer = (plat: AllergenesDuPlat, declarees: AllergiesDeclarees): boolean =>
  !allergenesInconnus(plat) && allergenesEnConflit(plat, declarees).length === 0
