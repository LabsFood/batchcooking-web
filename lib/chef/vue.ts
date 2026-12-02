'use client'

import { useSyncExternalStore } from 'react'
import { useAuth } from '@clerk/nextjs'

/* ─────────────────────────────────────────────────────────────────────────────
   Un écran en cartes ou en liste (retours de recette des 26 et 29/11) : « Mes
   plats », puis « Prestations ».

   Le choix est retenu d'une visite à l'autre, par navigateur et par compte (la
   clé porte l'écran et l'id Clerk : deux comptes sur le même ordinateur ne se
   partagent pas le réglage). Même mécanique que `lib/onboarding/reduit.ts`. Seule la
   liste s'écrit : les cartes restent l'affichage par défaut, et une valeur
   inconnue dans le stockage y ramène.
   ───────────────────────────────────────────────────────────────────────────── */

export type Vue = 'cartes' | 'liste'

const EVENEMENT = 'labsfood:vue'

/** Repli quand le stockage est refusé (navigation privée) : vaut pour cette visite. */
const memoire = new Map<string, Vue>()

function lire(cle: string): Vue {
  if (memoire.has(cle)) return memoire.get(cle)!
  try {
    return localStorage.getItem(cle) === 'liste' ? 'liste' : 'cartes'
  } catch {
    return 'cartes'
  }
}

function abonner(changement: () => void) {
  window.addEventListener('storage', changement)
  window.addEventListener(EVENEMENT, changement)
  return () => {
    window.removeEventListener('storage', changement)
    window.removeEventListener(EVENEMENT, changement)
  }
}

/** `[vue, choisir(vue)]` de cet écran, pour le compte connecté. */
export function useVue(ecran: 'plats' | 'prestations' | 'sessions'): [Vue, (vue: Vue) => void] {
  const { userId } = useAuth()
  const cle = `vue-${ecran}:${userId ?? 'anonyme'}`
  // Côté serveur : les cartes, le navigateur corrige au montage.
  const vue = useSyncExternalStore(abonner, () => lire(cle), () => 'cartes' as const)

  function choisir(suivante: Vue) {
    memoire.set(cle, suivante)
    try {
      if (suivante === 'liste') localStorage.setItem(cle, 'liste')
      else localStorage.removeItem(cle)
    } catch {
      // Stockage refusé : la mémoire suffit pour cette visite.
    }
    window.dispatchEvent(new Event(EVENEMENT))
  }

  return [vue, choisir]
}
