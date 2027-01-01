import type { MissionGroup, MissionLine } from '@/lib/api/bookings'

/** Une ligne que le client a en entier : personne ne l'achète. */
export const dejaLa = (l: MissionLine) => !!l.alreadyHave && !l.providedByChef

/** Le client en a une partie : on n'achète que la différence. */
export const enPartie = (l: MissionLine) => !dejaLa(l) && !l.providedByChef && !!l.haveQty

/** Ce qu'il faut acheter d'une ligne, une fois retiré ce que le client a. */
export const quantiteAAcheter = (l: MissionLine) => (enPartie(l) ? (l.toBuyQty ?? l.qty) : l.qty)

/** La réponse du client ne vaut que pour la ligne qu'il a vue : corrigée, elle tombe (règle de l'API). */
export const sansReponse = { alreadyHave: false, haveQty: null, toBuyQty: undefined }

/** La liste en deux : ce qui reste à acheter, par rayon, et ce que le client a déjà. */
export function partager(groupes: MissionGroup[]) {
  return {
    aAcheter: groupes
      .map((g) => ({ ...g, lines: g.lines.filter((l) => !dejaLa(l) && !l.providedByChef) }))
      .filter((g) => g.lines.length > 0),
    chezLeClient: groupes.flatMap((g) => g.lines.filter(dejaLa)),
  }
}
