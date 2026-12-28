'use client'

import { Loader2 } from 'lucide-react'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import { track } from '@/lib/analytics'
import type { DraftReply } from '@/lib/api/chef-assistant'
import { messagingErrorText, useSendMessage, type Conversation } from '@/lib/api/messaging'

/** Le brouillon, à droite comme les messages du batch cooker, mais cerné : rien n'est parti. */
export function BrouillonDeReponse({ reponse }: { reponse: DraftReply }) {
  return (
    <div className="flex justify-end" role="status">
      <div className="w-full rounded-2xl rounded-br-md border border-amber bg-paper p-4 lg:max-w-[70%]">
        <PrepareParArtemis />
        <p className="mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
          {reponse.text}
        </p>
        {reponse.reminders.length > 0 && (
          <div className="mt-2.5 space-y-0.5 text-[13px] leading-relaxed text-ink-mid">
            {reponse.reminders.map((rappel) => (
              <p key={rappel}>Rappel d’Artemis : {rappel}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** À la place de la saisie tant que le brouillon attend : c'est toujours le batch cooker qui envoie. */
export function ActionsDuBrouillon({
  conversation,
  texte,
  onModifier,
  onEcrire,
}: {
  conversation: Conversation
  texte: string
  onModifier: () => void
  /** Partir d'une page blanche. */
  onEcrire: () => void
}) {
  const envoi = useSendMessage(conversation)
  const envoyer = () =>
    envoi.mutate(
      {
        body: texte,
        attachments: [],
        attachmentPreviews: [],
        clientMessageId: crypto.randomUUID(),
      },
      { onSuccess: () => track('message_sent', { attachment_count: 0, has_text: true, prepare: true }) },
    )

  return (
    <div className="border-t border-[rgba(31,42,55,0.08)] pt-4">
      {envoi.isError && (
        <p role="alert" className="mb-2 text-xs text-red-700">
          {messagingErrorText(envoi.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button
          type="button"
          onClick={onModifier}
          disabled={envoi.isPending}
          className="btn btn-outline"
        >
          Modifier
        </button>
        <button
          type="button"
          onClick={envoyer}
          disabled={envoi.isPending}
          className="btn btn-amber flex-1 lg:flex-none lg:px-10"
        >
          {envoi.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Envoyer
        </button>
        <button
          type="button"
          onClick={onEcrire}
          disabled={envoi.isPending}
          className="min-h-[40px] w-full text-sm font-semibold text-ink-mid underline underline-offset-2 hover:text-navy lg:w-auto"
        >
          Écrire autre chose
        </button>
      </div>
    </div>
  )
}
