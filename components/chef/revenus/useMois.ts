'use client'

import { useState } from 'react'
import { useMyPayouts } from '@/lib/api/chef-money'
import { enRoute, expliquerMois, moisDe, moisPrecedent } from '@/lib/chef/mois'

/** Le mois en cours ; le précédent tant qu'aucun client n'a encore payé ce mois-ci. */
export function useMois() {
  const [mois] = useState(() => moisDe(new Date()))
  const precedent = moisPrecedent(mois)
  const aRecevoir = useMyPayouts('payable')
  // Toute l'année, et décembre dernier tant qu'on est en janvier.
  const annee = mois.slice(0, 4)
  const verses = useMyPayouts('paid', precedent < `${annee}-01` ? `${precedent}-01` : `${annee}-01-01`)
  const lignes = [...(aRecevoir.data?.lines ?? []), ...(verses.data?.lines ?? [])]
  return {
    chargement: aRecevoir.isPending || verses.isPending,
    erreur: aRecevoir.isLoadingError || verses.isLoadingError,
    explique: expliquerMois(lignes, mois) ?? expliquerMois(lignes, precedent),
    enRoute: enRoute(aRecevoir.data?.lines ?? []),
    /** Retenus sur ses versements de l'année : les prestations, elles, ne les connaissent pas. */
    fraisCesuAnnee: lignes
      .filter((l) => l.receivedAt && moisDe(l.receivedAt).startsWith(annee))
      .reduce((n, l) => n + l.cesuFeeCents, 0),
  }
}
