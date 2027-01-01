'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import type { Plan } from './chef-subscription'
import { useApiBlob, useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   Relevés mensuels et factures d'abonnement (`/me/chef/statements`, MajorD 22/12).

   Le relevé récapitule le mois (versements, commissions retenues, abonnement) et
   arrive au début du suivant ; il ne vaut pas facture. La facture d'abonnement
   est à part : une par paiement, déposée par Lab’s Food.
   ───────────────────────────────────────────────────────────────────────────── */

export interface StatementMonth {
  /** `AAAA-MM`. */
  month: string
  /** Faux : mois en cours, le relevé n'existe pas encore. */
  statementReady: boolean
  sessionsCount: number
  commissionCents: number
  netCents: number
  /** Les paiements du mois : deux quand on a changé de palier. */
  subscription: {
    id: string
    paidAt: string
    tierLabel: string
    plan: Plan
    amountHtCents: number
    amountVatCents: number
    vatRateBps: number
    amountTtcCents: number
    /** Nul : la facture n'est pas encore déposée. */
    invoiceNumber: string | null
  }[]
}

export function useMyStatements() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'chef-statements'],
    queryFn: () => apiFetch<StatementMonth[]>('/me/chef/statements'),
  })
}

export function useChefPdf() {
  const apiBlob = useApiBlob()
  return useMutation({
    mutationFn: async ({ path, fileName }: { path: string; fileName: string }) => {
      const url = URL.createObjectURL(await apiBlob(path))
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      URL.revokeObjectURL(url)
    },
  })
}
