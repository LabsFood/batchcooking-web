import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import config from '../next.config.mjs'

/* Une photo absente de `images.remotePatterns` est refusée par next/image (erreur 400) :
   la page s'affiche avec une image cassée, sans que le build le dise. */

function fichiersTsx(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => join(dossier, f))
}

const autorisees = (config.images?.remotePatterns ?? []).map((p) => p.pathname)

const photos = [...fichiersTsx('app'), ...fichiersTsx('components')].flatMap((fichier) => {
  const texte = readFileSync(fichier, 'utf8')
  // Une balise <img> simple ne passe pas par next/image.
  if (!/next\/image|AuthLayout/.test(texte)) return []
  return [...texte.matchAll(/https:\/\/images\.unsplash\.com(\/photo-[\w-]+)/g)].map((m) => ({
    fichier,
    photo: m[1],
  }))
})

describe('photos Unsplash servies par next/image', () => {
  it('en trouve dans le code', () => {
    expect(photos.length).toBeGreaterThan(0)
  })

  it.each(photos)('$photo est autorisée ($fichier)', ({ photo }) => {
    expect(autorisees).toContain(photo)
  })
})
