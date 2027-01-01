import { describe, expect, it } from 'vitest'
import { dessinDe, rangerVilles, secteurDe, type PageVille } from '@/lib/villes'

const ville = (name: string, plus: Partial<PageVille> = {}): PageVille => ({
  slug: `batch-cooker-a-${name.toLowerCase()}`,
  name,
  zone: false,
  chefCount: 1,
  ...plus,
})

describe('le secteur d’une ville', () => {
  it('donne le rayon quand seule la ville est déclarée', () => {
    expect(secteurDe(ville('Bordeaux', { cities: ['Bordeaux'], radiusKm: 20 })).communes).toBe(
      'Bordeaux, jusqu’à 20 km',
    )
  })

  it('cite cinq communes au plus, les plus connues d’abord', () => {
    const azur = ville('Côte d’Azur', {
      slug: 'batch-cooker-sur-la-cote-d-azur',
      cities: ['Fréjus', 'Nice', 'Antibes', 'Beausoleil', 'Cannes', 'Èze', 'Menton'],
    })
    expect(secteurDe(azur)).toEqual({
      titre: 'Communes desservies',
      communes: 'Nice, Cannes, Antibes, Fréjus, Beausoleil',
      autres: 2,
    })
  })

  it('dit la région entière plutôt que des communes', () => {
    const lyon = ville('Lyon', { wholeRegion: true, regionLabel: 'Auvergne-Rhône-Alpes', cities: ['Lyon'] })
    expect(secteurDe(lyon).communes).toBe('Lyon et toute la région')
  })

  it('se passe du secteur sur une API plus ancienne', () => {
    expect(secteurDe(ville('Marseille')).communes).toBe('Marseille')
    expect(secteurDe(ville('Montpellier')).communes).toBe('Montpellier et sa métropole')
  })
})

describe('les villes rangées', () => {
  it('à plat et par ordre alphabétique tant qu’elles sont peu, sans les villes vides', () => {
    const [groupe, ...reste] = rangerVilles([
      ville('Nice'),
      ville('Évreux'),
      ville('Paris', { chefCount: 0 }),
    ])
    expect(reste).toEqual([])
    expect(groupe.titre).toBeNull()
    expect(groupe.villes.map((v) => v.name)).toEqual(['Évreux', 'Nice'])
  })

  it('par région au-delà de douze, Monaco à la fin', () => {
    const douze = Array.from({ length: 12 }, (_, i) =>
      ville(`Ville${i}`, { regionLabel: i % 2 ? 'Occitanie' : 'Bretagne' }),
    )
    const groupes = rangerVilles([ville('Monaco', { regionLabel: null }), ...douze])
    expect(groupes.map((g) => [g.titre, g.villes.length])).toEqual([
      ['Bretagne', 6],
      ['Occitanie', 6],
      ['Hors de France', 1],
    ])
  })
})

it('une ville sans dessin prend le visuel neutre', () => {
  expect(dessinDe('batch-cooker-a-lyon')).toEqual({ src: '/villes/neutre.svg', sujet: null })
})
