import { describe, expect, it } from 'vitest'
import { codePropre, estCarteCadeau, titreDeLOnglet, titreDuChamp } from '@/lib/codes'

describe('un code saisi', () => {
  it('se lit malgré les espaces, les minuscules et le tiret du téléphone', () => {
    expect(codePropre(' lf–ab2c—d3ef-gh45 ')).toBe('LF-AB2C-D3EF-GH45')
  })

  it.each([
    ['LF-AB2C-D3EF-GH45', true],
    ['lfab2cd3efgh45', true],
    ['LF-AB', true], // Incomplète : on dit ce qui manque, au lieu de « code inconnu ».
    ['LFETE', false],
    ['BIENVENUE10', false],
  ])('« %s » est une carte cadeau : %s', (saisie, carte) =>
    expect(estCarteCadeau(saisie)).toBe(carte),
  )
})

describe('ce que la console a allumé', () => {
  const rien = { referral: false, promo: false, giftCards: false, giftCardsUsable: false }

  it.each([
    [null, null, null],
    [rien, null, null],
    [{ ...rien, giftCardsUsable: true }, 'Carte cadeau', 'Cartes cadeaux'],
    [{ ...rien, referral: true }, 'Code de parrainage', 'Parrainage'],
    [{ ...rien, promo: true }, 'Code promo', null],
    [
      { referral: true, promo: true, giftCards: true, giftCardsUsable: true },
      'Code promo ou carte cadeau',
      'Codes et cartes cadeaux',
    ],
  ])('%o', (enLigne, champ, onglet) => {
    expect(titreDuChamp(enLigne)).toBe(champ)
    expect(titreDeLOnglet(enLigne)).toBe(onglet)
  })
})
