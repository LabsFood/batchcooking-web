import { describe, expect, it } from 'vitest'
import { codePropre, estCarteCadeau } from '@/lib/codes'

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
