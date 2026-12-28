import { describe, expect, it } from 'vitest'
import { partager, quantiteAAcheter } from '@/lib/courses/partage'

const sel = { name: 'Sel', qty: 10, unit: 'g', alreadyHave: true, toBuyQty: 0 }
const riz = { name: 'Riz', qty: 400, unit: 'g', haveQty: 100, toBuyQty: 300 }
const ail = { name: 'Ail', qty: 2, unit: 'g', alreadyHave: true, providedByChef: true }

describe('la liste sans ce que le client a déjà', () => {
  it('sort des achats ce qu’il a, et le rayon vide avec', () => {
    const { aAcheter, chezLeClient } = partager([
      { aisle: 'epicerie', lines: [sel, riz] },
      { aisle: 'condiments', lines: [{ ...sel, name: 'Poivre' }, ail] },
    ])
    expect(aAcheter).toEqual([{ aisle: 'epicerie', lines: [riz] }])
    expect(chezLeClient.map((l) => l.name)).toEqual(['Sel', 'Poivre'])
  })

  it('n’achète que la différence quand il en a une partie', () => {
    expect(quantiteAAcheter(riz)).toBe(300)
    expect(quantiteAAcheter({ ...riz, haveQty: null })).toBe(400)
  })
})
