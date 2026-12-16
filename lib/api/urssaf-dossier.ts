'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'
import { COMMUNES_PAR_API, communesApi } from './referentials'

/* ─────────────────────────────────────────────────────────────────────────────
   Le dossier URSSAF du client (avance immédiate).

   Ce que l'URSSAF demande avant de pouvoir avancer le crédit d'impôt : état
   civil, lieu de naissance, coordonnées et compte bancaire. L'API le chiffre
   avant de le ranger ; Lab's Food le saisit pour le client sur l'espace de la
   coopérative. L'IBAN ne revient jamais : seulement ses 4 derniers
   chiffres (`ibanLast4`), et il se redonne à chaque modification.
   ───────────────────────────────────────────────────────────────────────────── */

export interface UrssafDossierAddress {
  line1: string
  line2?: string | null
  postalCode: string
  city: string
  /** Code INSEE du pays, `99100` pour la France. */
  countryCode: string
}

export interface UrssafDossierInput {
  civility: 'M' | 'F'
  birthName: string
  usageName?: string | null
  firstNames: string
  /** `AAAA-MM-JJ`. */
  birthDate: string
  birthCountryCode: string
  birthDepartmentCode?: string | null
  birthCommuneCode?: string | null
  birthCommuneName?: string | null
  mobilePhone: string
  email: string
  address: UrssafDossierAddress
  iban: string
  bic: string
  accountHolder: string
}

export interface MyUrssafDossier {
  filled: boolean
  filledAt: string | null
  updatedAt: string | null
  ibanLast4: string | null
  /** Tout sauf l'IBAN. */
  dossier: Omit<UrssafDossierInput, 'iban'> | null
  /**
   * Où en est l'avance immédiate auprès de l'URSSAF : `active` depuis `since`
   * (une session doit commencer après), `pending` tant que le client n'a pas
   * confirmé l'e-mail de l'URSSAF. Null ou absent : on ne sait pas, rien à dire.
   */
  advance?: {
    state: 'to_register' | 'pending' | 'active' | 'blocked'
    since: string | null
  } | null
}

const useKey = () => [...useMeKey(), 'profile', 'urssaf-dossier'] as const

export function useMyUrssafDossier() {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  return useQuery({
    queryKey: useKey(),
    queryFn: () => apiFetch<MyUrssafDossier>('/me/urssaf-dossier'),
    enabled: isLoaded && !!isSignedIn,
  })
}

/** Rafraîchit le dossier, la liste « Bien démarrer » et les options de paiement. */
function useRefreshAfter() {
  const qc = useQueryClient()
  const meKey = useMeKey()
  return () => {
    qc.invalidateQueries({ queryKey: [...meKey, 'profile'] })
    qc.invalidateQueries({ queryKey: [...meKey, 'payment-options'] })
  }
}

export function useSaveUrssafDossier() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshAfter()
  return useMutation({
    mutationFn: (input: UrssafDossierInput) =>
      apiFetch<MyUrssafDossier>('/me/urssaf-dossier', { method: 'PUT', body: input }),
    onSuccess: refresh,
  })
}

export function useDeleteUrssafDossier() {
  const apiFetch = useApiFetch()
  const refresh = useRefreshAfter()
  return useMutation({
    mutationFn: () => apiFetch<void>('/me/urssaf-dossier', { method: 'DELETE' }),
    onSuccess: refresh,
  })
}

/** Une commune de naissance, avec ce que l'URSSAF attend. */
export interface BirthCommune {
  nom: string
  /** Code INSEE de la commune (`75056`, `2A004`). */
  code: string
  /** Département sur trois caractères (`075`, `02A`, `971`). */
  departement: string
  /** « Seine-et-Marne » : départage deux communes du même nom. */
  departementNom: string | null
  /** Un code postal de la commune, pour la reconnaître (le premier, s'il y en a plusieurs). */
  codePostal: string | null
}

/** `75` → `075`, `2A` → `02A`, `971` reste `971`. */
const departementUrssaf = (code: string) => (code.length === 2 ? `0${code}` : code)

/**
 * Communes par nom, les plus peuplées d'abord, ou par code postal quand on en
 * tape un (cinq chiffres). Seulement les communes actuelles, outre-mer compris.
 * Un code postal incomplet n'interroge rien.
 *
 * Par l'API (`GET /referentials/communes`, `scope=france`), qui garde la base
 * officielle en mémoire : le navigateur ne dépend plus de geo.api.gouv.fr, qui
 * mettait parfois plus de 5 s à répondre (10/12). Sans API configurée (aperçu
 * local), la base officielle est lue en direct.
 */
export function useBirthCommunes(nom: string) {
  const q = nom.trim()
  const parCodePostal = /^\d{5}$/.test(q)
  const chiffresIncomplets = /^\d+$/.test(q) && !parCodePostal
  return useQuery({
    queryKey: ['communes-naissance', q.toLowerCase()],
    enabled: q.length >= 2 && !chiffresIncomplets,
    staleTime: Infinity,
    retry: 1,
    queryFn: async ({ signal }): Promise<BirthCommune[]> => {
      if (COMMUNES_PAR_API) {
        const communes = await communesApi(
          parCodePostal ? `postcode=${q}` : `q=${encodeURIComponent(q)}&scope=france`,
          signal,
        )
        return communes
          // Monaco répond aussi : ce n'est pas une commune de naissance française.
          .filter((c) => c.country !== 'MC')
          .slice(0, 8)
          .map((c) => ({
            nom: c.name,
            code: c.insee,
            departement: departementUrssaf(c.department),
            departementNom: c.departmentName ?? null,
            // Tapé, il est le bon ; sinon le premier de la commune.
            codePostal: parCodePostal ? q : (c.postcode ?? null),
          }))
      }
      return communesGeo(q, parCodePostal, signal)
    },
  })
}

async function communesGeo(q: string, parCodePostal: boolean, signal?: AbortSignal): Promise<BirthCommune[]> {
  const champs = 'fields=nom,code,codeDepartement,departement,codesPostaux'
  const res = await fetch(
    parCodePostal
      ? `https://geo.api.gouv.fr/communes?codePostal=${q}&${champs}`
      : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&${champs}&boost=population&limit=8`,
    { signal },
  )
  if (!res.ok) throw new Error('La recherche de communes est momentanément indisponible. Réessayez dans un instant.')
  return (
    (await res.json()) as {
      nom: string
      code: string
      codeDepartement: string
      departement?: { nom?: string }
      codesPostaux?: string[]
    }[]
  ).map(
    (c): BirthCommune => ({
      nom: c.nom,
      code: c.code,
      departement: departementUrssaf(c.codeDepartement),
      departementNom: c.departement?.nom ?? null,
      codePostal: parCodePostal ? q : (c.codesPostaux?.[0] ?? null),
    }),
  )
}
