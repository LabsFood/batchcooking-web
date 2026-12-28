import { describe, expect, it } from 'vitest'
import { montantsOffre } from '@/components/chef/tarifs/calculs'
import {
  apercuDuPrix,
  eurosDits,
  prixDetaille,
  prixSaisi,
  refusDuPrix,
  sommeDesPrix,
  tauxDit,
} from '@/lib/chef/argent'
import { lisible } from './outils'

const regles = { commissionBps: 2_000, taxCreditBps: 5_000, saleVatRateBps: 1_000 }

describe('le prix d’une prestation', () => {
  it('va du prix client au net : TVA, puis part de Lab’s Food sur le HT', () => {
    expect(apercuDuPrix(16_500, regles)).toEqual({
      ttcCents: 16_500,
      htCents: 15_000,
      vatCents: 1_500,
      vatRateBps: 1_000,
      partCents: 3_000,
      netCents: 12_000,
      apresCreditCents: 8_250,
    })
  })

  it('ne perd jamais un centime, quel que soit le prix', () => {
    for (let ttc = 1_000; ttc < 30_000; ttc += 37) {
      const p = apercuDuPrix(ttc, { ...regles, commissionBps: 1_500 })
      expect(p.htCents + p.vatCents).toBe(ttc)
      expect(p.netCents + p.partCents).toBe(p.htCents)
    }
  })

  it('relit une prestation enregistrée, sans rien deviner s’il manque un montant', () => {
    expect(
      prixDetaille({ amountTtc: 9_999, priceCents: 9_999, netCents: 7_727, commissionCents: 1_363 }),
    ).toMatchObject({ htCents: 9_090, vatCents: 909, vatRateBps: 1_000 })
    expect(prixDetaille({ priceCents: 9_999, netCents: 7_727 })).toBeNull()
  })

  it('additionne, et tait le taux quand il change d’une ligne à l’autre', () => {
    const a = apercuDuPrix(11_000, regles)
    const b = apercuDuPrix(12_000, { ...regles, saleVatRateBps: 2_000 })
    expect(sommeDesPrix([a, a])).toMatchObject({ ttcCents: 22_000, vatRateBps: 1_000 })
    expect(sommeDesPrix([a, b])).toMatchObject({ htCents: 20_000, vatRateBps: null })
  })

  it('compte le forfait courses dans le total d’une offre, seulement s’il les fait', () => {
    const offre = { priceCents: 15_000, shoppingIncluded: true, shoppingFeeCents: 1_500 }
    expect(montantsOffre(offre, regles)).toMatchObject({ total: 16_500, apresCredit: 8_250 })
    expect(montantsOffre({ ...offre, shoppingIncluded: false }, regles).total).toBe(15_000)
  })
})

describe('le prix saisi', () => {
  it.each([
    ['165', 16_500],
    ['127,50', 12_750],
    [' 1 250,5 € ', 125_050],
    ['', null],
    ['abc', null],
    ['-3', null],
    ['0', null],
  ])('« %s »', (saisie, cents) => expect(prixSaisi(saisie)).toBe(cents))

  it('refuse comme l’API', () => {
    expect(refusDuPrix(null, null)).toMatch(/Indiquez/)
    expect(refusDuPrix(2_000_001, null)).toMatch(/20 000/)
    expect(refusDuPrix(1_200, apercuDuPrix(1_200, regles))).toMatch(/trop bas/)
    expect(refusDuPrix(16_500, apercuDuPrix(16_500, regles))).toBeNull()
  })

  it('n’écrit les centimes que s’il y en a', () => {
    expect(lisible(eurosDits(16_500))).toBe('165 €')
    expect(lisible(eurosDits(12_750))).toBe('127,50 €')
    expect(lisible(tauxDit(550))).toBe('5,5 %')
  })
})
