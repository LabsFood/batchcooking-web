'use client'

import { useState } from 'react'
import { useDatesPrevues, useMesSeries, type Rythme } from '@/lib/api/series'
import { nomDuJour, rythmeLabel } from '@/lib/client/series'

/** Lundi vaut 0, à l'heure de Paris. */
const jourDeSemaine = (iso: string) =>
  (new Date(
    `${new Date(iso).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' })}T12:00:00Z`,
  ).getUTCDay() +
    6) %
  7

/**
 * Le rythme d'une réservation : une seule fois, ou la première de sessions
 * régulières. `ouvert` suit l'interrupteur de la console ; fermé, rien ne part.
 */
export function useRythmeResa({
  regulier,
  offerId,
  startsAt,
}: {
  /** Arrivé par « Rendre régulier » : chaque semaine, déjà choisi. */
  regulier: boolean
  offerId: string | undefined
  startsAt: string
}) {
  const series = useMesSeries()
  const ouvert = series.data?.enabled === true
  const [choix, setChoix] = useState<Rythme | null>(regulier ? 1 : null)
  const valeur = ouvert ? choix : null

  const cle = [offerId, startsAt, valeur].join('|')
  const dates = useDatesPrevues(
    valeur && offerId && startsAt ? { serviceOfferId: offerId, startsAt, everyWeeks: valeur } : null,
  )
  // Un autre créneau, un autre rythme : les dates prévues changent, les remplacements aussi.
  const [remplacees, setRemplacees] = useState<{ cle: string; par: Record<string, string> }>({
    cle: '',
    par: {},
  })
  const deplacees = remplacees.cle === cle ? remplacees.par : {}
  const moved = Object.entries(deplacees).map(([plannedOn, debut]) => ({ plannedOn, startsAt: debut }))

  return {
    ouvert,
    valeur,
    choisir: setChoix,
    dates: { chargement: dates.isPending && !dates.isError, liste: dates.data?.dates ?? null },
    deplacees,
    deplacer: (plannedOn: string, debut: string) =>
      setRemplacees({ cle, par: { ...deplacees, [plannedOn]: debut } }),
    joursAvant: series.data?.confirmDays ?? 10,
    /** Ce qui part avec la réservation. */
    corps: valeur
      ? { repeat: { everyWeeks: valeur, ...(moved.length > 0 ? { moved } : {}) } }
      : {},
    recap: valeur
      ? {
          valeur: startsAt
            ? `${rythmeLabel(valeur)}, le ${nomDuJour(jourDeSemaine(startsAt))}`
            : rythmeLabel(valeur),
          detail: 'Vous ne confirmez aujourd’hui que la première session.',
        }
      : null,
  }
}
