'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/** « Ce qu'Artemis retient » : `/me/taste-memory`. */
export interface TasteMemory {
  /** « Utiliser mes avis et mes messages » : éteint par défaut. */
  enabled: boolean
  consent: { version: string; text: string }
  notes: {
    id: string
    label: string
    source: 'memo' | 'review' | 'messages' | 'fridge'
    /** « Votre mémo », « Messages avec Amina ». */
    from: string
    kind: 'like' | 'dislike' | 'mild'
  }[]
}

export function useTasteMemory() {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const key = [...useMeKey(), 'taste-memory']
  return useQuery({
    queryKey: key,
    queryFn: () => apiFetch<TasteMemory>('/me/taste-memory'),
    enabled: isLoaded && !!isSignedIn,
  })
}

type TasteAction = { enabled: boolean; consentVersion: string } | { forget: string }

export function useTasteAction() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const key = [...useMeKey(), 'taste-memory']
  return useMutation({
    mutationFn: (action: TasteAction) =>
      'forget' in action
        ? apiFetch<TasteMemory>(`/me/taste-memory/notes/${action.forget}`, { method: 'DELETE' })
        : apiFetch<TasteMemory>('/me/taste-memory/consent', { method: 'PUT', body: action }),
    onSuccess: (memory) => qc.setQueryData(key, memory),
  })
}
