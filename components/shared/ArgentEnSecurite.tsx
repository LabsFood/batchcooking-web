'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { useOpenSupport } from '@/lib/api/messaging'
import { cn } from '@/lib/utils'

/* ─────────────────────────────────────────────────────────────────────────────
   Quand l'argent n'a pas suivi (A21, MajorD, 08/12) : un seul modèle, partout.

   Toujours dans le même ordre :
   1. ce qui est sûr (« Rien n'a été débité », « Votre session est maintenue ») ;
   2. ce qui s'est passé, en une phrase ;
   3. une ou deux actions, puis « Écrire à l'équipe ».

   Aux couleurs de l'alerte « à régler » (ambré doux) : un paiement refusé
   demande un geste, ce n'est pas une catastrophe. Pas de bloc rouge.
   ───────────────────────────────────────────────────────────────────────────── */

export type ActionArgent = {
  label: string
  onClick: () => void
  disabled?: boolean
  pending?: boolean
}

export function ArgentEnSecurite({
  rassure,
  raison,
  actions = [],
  espace,
  className,
}: {
  /** Ce qui est sûr, en une phrase : le titre de l'encart. */
  rassure: ReactNode
  /** Ce qui s'est passé et quoi faire, en une ou deux phrases. */
  raison: ReactNode
  /** Une ou deux actions ; la première est le bouton principal. */
  actions?: ActionArgent[]
  /** Où mène « Écrire à l'équipe » : la messagerie de l'espace. */
  espace: 'client' | 'chef'
  className?: string
}) {
  const router = useRouter()
  const support = useOpenSupport()
  const messagerie = espace === 'chef' ? '/espace-chef/messagerie' : '/espace-client/messages'

  const ecrire = () =>
    support.mutate(undefined, {
      onSuccess: (conversation) => router.push(`${messagerie}?c=${conversation.id}`),
      // Le fil support n'a pas pu s'ouvrir : la messagerie propose de le créer.
      onError: () => router.push(messagerie),
    })

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-amber/45 bg-[var(--warn-soft)] px-4 py-3.5 text-navy',
        className,
      )}
    >
      <p className="flex items-start gap-2 text-sm font-bold leading-snug">
        <ShieldCheck className="mt-px h-[18px] w-[18px] shrink-0 text-mint-ink" aria-hidden />
        <span>{rassure}</span>
      </p>
      <p className="mt-1 pl-[26px] text-[13px] leading-relaxed text-ink-mid">{raison}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-[26px]">
        {actions.map((a, i) => (
          <button
            key={a.label}
            type="button"
            onClick={a.onClick}
            disabled={a.disabled || a.pending}
            className={cn('btn text-xs disabled:opacity-50', i === 0 ? 'btn-primary' : 'btn-outline')}
          >
            {a.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {a.label}
          </button>
        ))}
        <button
          type="button"
          onClick={ecrire}
          disabled={support.isPending}
          className="px-1 text-xs font-semibold text-ink-mid underline underline-offset-2 hover:text-navy disabled:opacity-50"
        >
          Écrire à l’équipe
        </button>
      </div>
    </div>
  )
}
