'use client'

import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { isBookingOpen, type Booking, type BookingStatus } from '@/lib/api/bookings'
import { plie } from '@/lib/chef/plats-filtre'

/* ─────────────────────────────────────────────────────────────────────────────
   Les listes de sessions : « Mes sessions » (client) et « Prestations » (batch
   cooker). Refonte du 01/12 (A19).

   Une seule barre pour les deux : la recherche, le menu « Statut » rangé en
   À faire / En cours / Historique, le tri, la bascule cartes ou liste. Les
   onglets Toutes / À venir / Passées ont disparu : ils doublaient le menu. La
   liste se range toujours en deux sections, « À venir » puis « Passées » par mois.

   Recherche, statut et tri vivent dans l'adresse (`?q=`, `?statut=`, `?tri=`) :
   revenir d'un détail par le bouton retour du navigateur les retrouve. On les
   écrit avec `history.replaceState`, que Next suit : taper dans la recherche
   n'empile pas une entrée d'historique par lettre.
   ───────────────────────────────────────────────────────────────────────────── */

export type Tri = 'prochaines' | 'recentes' | 'anciennes' | 'montant'

export const TRIS: { id: Tri; label: string; court: string }[] = [
  { id: 'prochaines', label: 'Prochaines d’abord', court: 'Prochaines' },
  { id: 'recentes', label: 'Plus récentes d’abord', court: 'Récentes' },
  { id: 'anciennes', label: 'Plus anciennes d’abord', court: 'Anciennes' },
  { id: 'montant', label: 'Montant le plus élevé', court: 'Montant' },
]

export type GroupeStatut = 'faire' | 'cours' | 'historique'

export const GROUPES: { id: GroupeStatut; label: string }[] = [
  { id: 'faire', label: 'À faire' },
  { id: 'cours', label: 'En cours' },
  { id: 'historique', label: 'Historique' },
]

/** La valeur du menu qui garde tout ce qui attend un geste, quelle que soit l'étiquette. */
export const A_FAIRE = 'a-faire'

/** Un statut connu d'un côté : où il se range, et s'il reste au menu quand il est vide. */
export interface StatutConnu {
  label: string
  groupe: GroupeStatut
  /** Montré grisé à zéro : les statuts du parcours normal, pas les cas rares. */
  toujours?: boolean
}

export interface OptionStatut {
  label: string
  groupe: GroupeStatut
  count: number
  /** Le statut d'une prestation qui porte cette étiquette : sa couleur. */
  status: BookingStatus | null
}

/**
 * Les options du menu, dans l'ordre du catalogue, avec leur nombre. Une étiquette
 * absente du catalogue (l'API en ajoute une) se range d'après la prestation.
 */
export function optionsStatut<T extends Booking>(
  items: readonly T[],
  catalogue: readonly StatutConnu[],
  etiquette: (b: T) => string,
): OptionStatut[] {
  const vues = new Map<string, { count: number; status: BookingStatus; ouverte: boolean }>()
  for (const b of items) {
    const label = etiquette(b)
    const deja = vues.get(label)
    if (deja) deja.count += 1
    else vues.set(label, { count: 1, status: b.status, ouverte: isBookingOpen(b) })
  }
  const options: OptionStatut[] = []
  for (const s of catalogue) {
    const vu = vues.get(s.label)
    if (vu || s.toujours) {
      options.push({ label: s.label, groupe: s.groupe, count: vu?.count ?? 0, status: vu?.status ?? null })
    }
    vues.delete(s.label)
  }
  for (const [label, vu] of vues) {
    options.push({ label, groupe: vu.ouverte ? 'cours' : 'historique', count: vu.count, status: vu.status })
  }
  return options
}

const temps = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0)

/** Range une section selon le tri choisi. `ouverte` : la section « À venir ». */
function ranger<T extends Booking>(items: T[], tri: Tri, ouverte: boolean, montant: (b: T) => number) {
  const date = (a: T, b: T) => temps(a.startsAt) - temps(b.startsAt)
  switch (tri) {
    case 'recentes':
      return items.sort((a, b) => -date(a, b))
    case 'anciennes':
      return items.sort(date)
    case 'montant':
      return items.sort((a, b) => montant(b) - montant(a) || date(a, b))
    default:
      // L'agenda se lit dans l'ordre à venir, l'historique du plus récent au plus ancien.
      return items.sort((a, b) => (ouverte ? date(a, b) : -date(a, b)))
  }
}

const moisDe = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })

export interface Sections<T> {
  aVenir: T[]
  /** Les passées, par mois : l'ordre des mois suit le tri. */
  passees: { mois: string; items: T[] }[]
  nbPassees: number
}

export function sections<T extends Booking>(
  items: readonly T[],
  tri: Tri,
  montant: (b: T) => number,
  /** Donnée : une session dont l'heure de fin est passée quitte « À venir », même pas clôturée. */
  maintenant?: Date,
): Sections<T> {
  // Une session réalisée reste « ouverte » côté API (en attente de clôture), mais elle a eu lieu :
  // on la range avec les passées pour que « À venir » ne montre que ce qui arrive.
  const finie = (b: T) => !!maintenant && !!b.endsAt && new Date(b.endsAt) < maintenant
  const avenir = (b: T) => isBookingOpen(b) && b.status !== 'delivered' && !finie(b)
  const aVenir = ranger(items.filter(avenir), tri, true, montant)
  const passees = ranger(items.filter((b) => !avenir(b)), tri, false, montant)
  // Les mois gardent l'ordre de leur première session : un tri par montant reste rangé par mois.
  const parMois = new Map<string, T[]>()
  const ordreMois = [...passees].sort((a, b) =>
    tri === 'anciennes' ? temps(a.startsAt) - temps(b.startsAt) : temps(b.startsAt) - temps(a.startsAt),
  )
  for (const b of ordreMois) {
    const m = b.startsAt ? moisDe(b.startsAt) : 'Date à confirmer'
    if (!parMois.has(m)) parMois.set(m, [])
  }
  for (const b of passees) parMois.get(b.startsAt ? moisDe(b.startsAt) : 'Date à confirmer')!.push(b)
  return {
    aVenir,
    passees: [...parMois].map(([mois, liste]) => ({ mois, items: liste })),
    nbPassees: passees.length,
  }
}

export interface Filtres {
  recherche: string
  statut: string | null
  tri: Tri
}

const estTri = (v: string | null): v is Tri => TRIS.some((t) => t.id === v)

/**
 * Les filtres de la liste, lus dans l'adresse au premier rendu puis tenus ici :
 * la recherche réagit à chaque lettre sans attendre le routeur.
 */
export function useFiltresListe(): [Filtres, (patch: Partial<Filtres>) => void] {
  const params = useSearchParams()
  const [filtres, setFiltres] = useState<Filtres>(() => ({
    recherche: params.get('q') ?? '',
    statut: params.get('statut'),
    tri: estTri(params.get('tri')) ? (params.get('tri') as Tri) : 'prochaines',
  }))

  const changer = useCallback((patch: Partial<Filtres>) => {
    setFiltres((avant) => {
      const apres = { ...avant, ...patch }
      try {
        const url = new URL(window.location.href)
        const poser = (cle: string, valeur: string | null) =>
          valeur ? url.searchParams.set(cle, valeur) : url.searchParams.delete(cle)
        poser('q', apres.recherche.trim() || null)
        poser('statut', apres.statut)
        poser('tri', apres.tri === 'prochaines' ? null : apres.tri)
        window.history.replaceState(window.history.state, '', url)
      } catch {
        // Adresse non modifiable (aperçu, iframe) : les filtres restent en mémoire.
      }
      return apres
    })
  }, [])

  return [filtres, changer]
}

/** Le nombre de sessions de chaque option, recalculé sur la recherche en cours. */
export function useOptions<T extends Booking>(
  items: readonly T[],
  catalogue: readonly StatutConnu[],
  etiquette: (b: T) => string,
) {
  return useMemo(() => optionsStatut(items, catalogue, etiquette), [items, catalogue, etiquette])
}

/**
 * La recherche : sans accents, sans casse, sur ce que la carte affiche. Le texte
 * tapé est cherché tel quel, jamais compilé en expression régulière.
 */
export function correspond(textes: readonly (string | null | undefined)[], recherche: string): boolean {
  const cherche = plie(recherche)
  if (!cherche) return true
  return textes.some((t) => t && plie(t).includes(cherche))
}

/** Le jour en toutes lettres, pour qu'on retrouve « mardi » ou « décembre ». */
export const jourComplet = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : null
