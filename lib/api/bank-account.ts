'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   Le RIB de l'entreprise du batch cooker (MajorD 02/12) : le compte où Lab's Food
   fait un virement quand l'argent ne passe pas par Stripe (CESU, avance
   immédiate, ou compte Stripe bloqué).

   L'IBAN part une seule fois vers l'API, qui le chiffre ; il ne revient jamais
   ici, seulement ses 4 derniers chiffres. Le document va directement dans le
   stockage privé, comme les pièces du dossier :
     1. `POST /me/bank-account/upload-url`  → URL privée + uploadId
     2. `PUT` du fichier vers cette URL
     3. `PUT /me/bank-account` avec l'IBAN, le BIC, le titulaire et l'uploadId
   ───────────────────────────────────────────────────────────────────────────── */

export type BankAccountStatus = 'missing' | 'pending' | 'verified' | 'rejected'

export interface BankAccount {
  status: BankAccountStatus
  holderName: string | null
  ibanCountry: string | null
  ibanLast4: string | null
  bic: string | null
  document: { fileName: string; mimeType: string; sizeBytes: number } | null
  submittedAt: string | null
  /** Écrit par l'équipe, lu tel quel. */
  rejectionReason: string | null
}

export const BANK_STATUS_LABEL: Record<BankAccountStatus, string> = {
  missing: 'À déposer',
  pending: 'En vérification',
  verified: 'Vérifié',
  rejected: 'À renvoyer',
}

interface UploadTicket {
  uploadId: string
  url: string
  method?: string
  headers?: Record<string, string>
}

export function useBankAccount() {
  const apiFetch = useApiFetch()
  const meKey = useMeKey()
  return useQuery({
    queryKey: [...meKey, 'bank-account'],
    queryFn: () => apiFetch<BankAccount>('/me/bank-account'),
    retry: false,
  })
}

export interface SaveBankAccountInput {
  holderName: string
  iban: string
  bic: string
  file: File
}

/** Dépose le document puis enregistre le RIB. L'erreur dit à quelle étape ça a cassé. */
export function useSaveBankAccount() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: async ({ file, ...compte }: SaveBankAccountInput) => {
      const ticket = await apiFetch<UploadTicket>('/me/bank-account/upload-url', {
        method: 'POST',
        body: { mimeType: file.type, sizeBytes: file.size },
      })
      // Le fichier part directement vers le stockage privé, sans transiter par l'API.
      const res = await fetch(ticket.url, {
        method: ticket.method || 'PUT',
        headers: ticket.headers ?? { 'Content-Type': file.type },
        body: file,
      }).catch(() => null)
      if (!res?.ok) throw new Error('Le document n’a pas pu être envoyé. Réessayez.')
      return apiFetch<BankAccount>('/me/bank-account', {
        method: 'PUT',
        body: { ...compte, uploadId: ticket.uploadId, fileName: file.name },
      })
    },
    onSuccess: (compte) => qc.setQueryData([...meKey, 'bank-account'], compte),
  })
}

/** Ouvre le RIB déposé (lien privé de 5 minutes). */
export function useBankAccountDocument() {
  const apiFetch = useApiFetch()
  return useMutation({
    mutationFn: () => apiFetch<{ url: string }>('/me/bank-account/document-url'),
  })
}

/* ── Contrôles locaux : le même calcul que l'API, pour répondre à la frappe ── */

export const compactIban = (iban: string) => iban.replace(/[\s.-]/g, '').toUpperCase()

/** Clé ISO 13616 (mod 97). L'API refait le contrôle : ceci ne sert qu'à prévenir tôt. */
export function ibanValide(saisi: string): boolean {
  const iban = compactIban(saisi)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false
  const range = iban.slice(4) + iban.slice(0, 4)
  let reste = 0
  for (const c of range) {
    const chiffres = /\d/.test(c) ? c : String(c.charCodeAt(0) - 55)
    for (const d of chiffres) reste = (reste * 10 + Number(d)) % 97
  }
  return reste === 1
}

export const bicValide = (bic: string) =>
  /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(bic.replace(/\s/g, '').toUpperCase())

/** `FR76 3000 6000 …` : groupé par 4 pour la saisie. */
export const groupeIban = (saisi: string) =>
  compactIban(saisi).replace(/(.{4})(?=.)/g, '$1 ')
