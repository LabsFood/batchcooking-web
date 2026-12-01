/* ─────────────────────────────────────────────────────────────────────────────
   L'export de la liste de courses (MajorD, 01/12) : le même texte, rangé par
   rayon, chez le client et chez le batch cooker. Peu importe qui fait les
   courses, les deux ont la même sortie.

   Aucun import à l'exécution hors des libellés : le module se vérifie seul.
   ───────────────────────────────────────────────────────────────────────────── */

import { aisleLabel, displayQuantity } from '@/lib/recipe-fields'

export interface LigneExport {
  name: string
  qty: number
  unit: string
  alreadyHave?: boolean
  toBuyQty?: number
  haveQty?: number | null
  providedByChef?: boolean
}

export interface RayonExport {
  aisle: string
  lines: LigneExport[]
}

/**
 * « Fruits et légumes\n- Poivron : 5 pièces » : une section par rayon, sans ce qui est
 * déjà au placard (`alreadyHave`, ou ce que `ecarter` dit), la quantité restante
 * quand le client en a une partie. Les rayons vides disparaissent.
 */
export function listeEnTexte(
  rayons: RayonExport[],
  options: {
    libelles?: { code: string; label: string }[]
    ecarter?: (aisle: string, ligne: LigneExport, rang: number) => boolean
    titre?: string
  } = {},
): string {
  const sections = rayons
    .map(({ aisle, lines }) => {
      const reste = lines.filter(
        (l, i) => !l.alreadyHave && !l.providedByChef && !options.ecarter?.(aisle, l, i),
      )
      if (reste.length === 0) return ''
      const titre = aisleLabel(aisle, options.libelles) ?? aisle
      return `${titre}\n${reste
        .map((l) => `- ${l.name} : ${displayQuantity(l.haveQty ? (l.toBuyQty ?? l.qty) : l.qty, l.unit)}`)
        .join('\n')}`
    })
    .filter(Boolean)
  return [options.titre, ...sections].filter(Boolean).join('\n\n')
}

/** Télécharge le texte dans un fichier `.txt`, sans serveur. */
export function telechargerTexte(nom: string, texte: string) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
