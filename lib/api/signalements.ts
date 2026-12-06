'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   « Signaler un problème » (06/12).

   Le batch cooker dit à Lab’s Food ce qui s’est passé sur une prestation :
   faite mais pas pointée, client absent, empêchement… Le message part dans sa
   conversation avec l’équipe, qui tranche depuis la console (passer en
   réalisée, annuler, ou classer). Un seul signalement ouvert à la fois : la
   fiche de la prestation le montre dans `issue` tant que l’équipe n’a pas
   répondu.
   ───────────────────────────────────────────────────────────────────────────── */

export type IssueReason =
  | 'done_not_recorded'
  | 'client_absent'
  | 'chef_absent'
  | 'client_wants_cancel'
  | 'other'

export const ISSUE_REASONS: { value: IssueReason; label: string; hint: string }[] = [
  {
    value: 'done_not_recorded',
    label: 'Prestation faite, mais pas pointée',
    hint: 'Vous avez cuisiné, l’étape n’a pas été enregistrée.',
  },
  {
    value: 'client_absent',
    label: 'Client absent',
    hint: 'Personne pour vous ouvrir à l’heure prévue.',
  },
  {
    value: 'chef_absent',
    label: 'Je n’ai pas pu venir',
    hint: 'Un empêchement de votre côté.',
  },
  {
    value: 'client_wants_cancel',
    label: 'Le client veut annuler',
    hint: 'Il vous l’a dit sur place ou par message.',
  },
  { value: 'other', label: 'Autre', hint: 'Précisez ce qui s’est passé.' },
]

/** Le dernier signalement de la prestation, tel que `GET /chef/bookings/{id}` le renvoie. */
export interface BookingIssue {
  id: string
  reason: IssueReason
  reasonLabel: string
  reportedAt: string
  resolution: 'completed' | 'cancelled' | 'dismissed' | null
  resolvedAt: string | null
}

/** Un signalement que l’équipe n’a pas encore traité. */
export const issueOpen = (issue?: BookingIssue | null): issue is BookingIssue =>
  Boolean(issue && !issue.resolvedAt)

export const DETAILS_MIN = 3
export const DETAILS_MAX = 1000

export function useReportIssue() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()
  return useMutation({
    mutationFn: ({
      id,
      reason,
      details,
    }: {
      id: string
      reason: IssueReason
      details?: string
    }) =>
      apiFetch<{ id: string; reportedAt: string }>(`/chef/bookings/${id}/report-issue`, {
        method: 'POST',
        body: details ? { reason, details } : { reason },
      }),
    onSuccess: (_answer, { id }) => {
      qc.invalidateQueries({ queryKey: [...meKey, 'chef-booking', id] })
    },
  })
}
