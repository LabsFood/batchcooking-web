import { useEffect, useState } from 'react'
import {
  moisAVenir,
  moisDe,
  semaineParDefaut,
  semainesAVenir,
  semainesDuMois,
  useWeeksMenus,
  type WeekCard,
} from '@/lib/api/menus'

/* ── Filtres ───────────────────────────────────────────────────────────────── */

export interface MenuFilters {
  /** Au mois (par défaut là où la période se choisit) ou à la semaine. */
  mode: 'semaine' | 'mois'
  setMode: (v: 'semaine' | 'mois') => void
  /** Le lundi de la semaine regardée, `AAAA-MM-JJ`. */
  semaine: string
  setSemaine: (v: string) => void
  /** Les six lundis proposés, à partir de la semaine en cours. */
  semaines: string[]
  /** Le mois regardé en mode « mois », `AAAA-MM`. */
  mois: string
  setMois: (v: string) => void
  /** Les mois proposés, à partir du mois en cours. */
  moisListe: string[]
  query: string
  setQuery: (v: string) => void
  region: string
  setRegion: (v: string) => void
  diets: string[]
  toggleDiet: (d: string) => void
  shoppingOnly: boolean
  setShoppingOnly: (v: boolean) => void
  /** Les cartes de la semaine, telles que l'API les renvoie. */
  menus: WeekCard[]
  /** La semaine couverte, pour l'annoncer. */
  week?: { start: string; end: string }
  isPending: boolean
  isLoadingError: boolean
  refetch: () => void
  /** Vrai dès qu'un filtre est posé — sert à proposer la remise à zéro. */
  active: boolean
  reset: () => void
}

/**
 * `cityPage` : la page ville qui l'appelle, ses batch cookers seulement.
 * `modeInitial` : `'mois'` ouvre sur tout le mois en cours (MajorD, 11/12),
 * pour les écrans qui ont le sélecteur de période ; les autres restent à la
 * semaine, faute de pouvoir en changer.
 */
export function useMenuFilters(
  cityPage?: string,
  modeInitial: 'semaine' | 'mois' = 'semaine',
): MenuFilters {
  /* Figées au montage : lire l'horloge pendant le rendu rendrait la liste
     différente à chaque passage, et la semaine choisie sauterait. */
  const [semaines] = useState(() => semainesAVenir())
  const [moisListe] = useState(() => moisAVenir())
  const [mode, setModeBrut] = useState<'semaine' | 'mois'>(modeInitial)
  const [semaine, setSemaine] = useState(() => semaineParDefaut())
  /* Au mois, on ouvre sur le mois en cours, même le week-end où la semaine
     par défaut est déjà celle d'après (et parfois du mois suivant). */
  const [mois, setMois] = useState(() =>
    modeInitial === 'mois' ? moisListe[0] : moisDe(semaineParDefaut()),
  )
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('all')
  const [diets, setDiets] = useState<string[]>([])
  const [shoppingOnly, setShoppingOnly] = useState(false)

  /* La recherche part 300 ms après la dernière frappe : au mois, chaque
     requête en vaut quatre ou cinq, et la route publique est limitée à
     soixante appels par minute. */
  const [queryApi, setQueryApi] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQueryApi(query), 300)
    return () => clearTimeout(t)
  }, [query])

  /* Passer au mois ouvre sur celui de la semaine regardée : on ne perd pas
     le fil de ce qu'on était en train de consulter. */
  const setMode = (m: 'semaine' | 'mois') => {
    if (m === 'mois') {
      const courant = moisDe(semaine)
      setMois(moisListe.includes(courant) ? courant : moisListe[0])
    }
    setModeBrut(m)
  }

  const weeks = mode === 'mois' ? semainesDuMois(mois, semaines[0]) : [semaine]
  const q = useWeeksMenus(weeks, {
    cityPage,
    q: queryApi || undefined,
    region: region === 'all' ? undefined : region,
    diets: diets.length > 0 ? diets : undefined,
    shoppingIncluded: shoppingOnly || undefined,
    limit: 40,
  })

  return {
    mode,
    setMode,
    semaine,
    setSemaine,
    semaines,
    mois,
    setMois,
    moisListe,
    query,
    setQuery,
    region,
    setRegion,
    diets,
    toggleDiet: (d) =>
      setDiets((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d])),
    shoppingOnly,
    setShoppingOnly,
    menus: q.cards,
    week: q.week,
    isPending: q.isPending,
    isLoadingError: q.isLoadingError,
    refetch: q.refetch,
    /* La période n'y compte pas : remettre les filtres à zéro ne doit pas
       renvoyer quelqu'un sur une autre semaine que celle qu'il regarde. */
    active: query !== '' || region !== 'all' || diets.length > 0 || shoppingOnly,
    reset: () => {
      setQuery('')
      setRegion('all')
      setDiets([])
      setShoppingOnly(false)
    },
  }
}

/* ── Panneau de filtres (tiroir mobile) ────────────────────────────────────────────────────── */

/** Combien de filtres sont posés — la semaine n'y compte pas, comme dans `active`. */
export function nbFiltres(f: MenuFilters): number {
  return (f.query ? 1 : 0) + (f.region !== 'all' ? 1 : 0) + f.diets.length + (f.shoppingOnly ? 1 : 0)
}

/** « Cette semaine », « Semaine prochaine », « Dans 3 semaines ». */
export function semaineRelative(rang: number): string {
  if (rang <= 0) return 'Cette semaine'
  if (rang === 1) return 'Semaine prochaine'
  return `Dans ${rang} semaines`
}

/** Le lundi et le dimanche d'une semaine donnée par son lundi `AAAA-MM-JJ`. */
export function bornes(lundi: string): { from: Date; to: Date } {
  const from = new Date(`${lundi}T00:00:00`)
  const to = new Date(from)
  to.setDate(to.getDate() + 6)
  return { from, to }
}

/** `AAAA-MM` d'une date, dans le fuseau du visiteur. */
export const cleMois = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
