import { describe, expect, it } from 'vitest'
import type { WeekCard } from '@/lib/api/menus'
import { cartesServies } from '@/lib/menu/cartes-servies'

const carte = (nom: string, plats: string[], slug: string | null = nom.toLowerCase()) =>
  ({
    chef: { displayName: nom, slug, citySlug: 'batch-cooker-a-nice', city: 'Nice' },
    dishes: plats.map((name) => ({ name })),
  }) as unknown as WeekCard

describe('les cartes servies dans le HTML', () => {
  it('donne le nom, l’adresse, la ville et cinq plats au plus, sans doublon', () => {
    expect(cartesServies([carte('Ivy', ['a', 'a', 'b', 'c', 'd', 'e', 'f'])])).toEqual([
      { nom: 'Ivy', href: '/menu/batch-cooker-a-nice/ivy', ville: 'Nice', plats: ['a', 'b', 'c', 'd', 'e'] },
    ])
  })

  it('laisse de côté qui n’a pas de vitrine, et s’arrête à six cartes', () => {
    const huit = Array.from({ length: 8 }, (_, i) => carte(`Chef${i}`, []))
    const servies = cartesServies([carte('Sans', [], null), ...huit])
    expect(servies).toHaveLength(6)
    expect(servies[0].nom).toBe('Chef0')
  })
})
