'use client'

import { useRef, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, Loader2 } from 'lucide-react'

/* ─────────────────────────────────────────────────────────────────────────────
   Demander confirmation, et dire ce qui va se passer.

   Un geste dont les conséquences sortent de l'écran mérite une phrase avant,
   pas un regret après : publier une carte la rend visible de tous les clients,
   la dépublier la retire des semaines où elle était programmée. Le dialogue
   n'est pas là pour ralentir, il est là pour nommer.

   Échap et le fond ferment, le focus part sur l'action, le défilement se
   bloque : un dialogue qu'on ne peut pas fermer est un bug qu'on a déjà payé
   une fois dans ce projet.

   Construit sur Radix, comme DocDialog : posé par-dessus une fiche Radix, il
   reste cliquable. Un simple <div> à côté de la fiche, lui, ne recevait plus
   aucun clic (Radix coupe les clics hors de sa propre pile).

   Supprimer un compte ou résilier (MajorD, 22/12) : `points` remplace la phrase
   par des puces courtes, avec une pastille d'alerte rouge, et le focus part sur
   le bouton qui renonce. `alternative` propose mieux que le geste irréversible.
   Sans `lead`, les boutons s'empilent sur toute la largeur.
   ───────────────────────────────────────────────────────────────────────────── */

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  lead,
  points,
  alternative,
  detail,
  confirmLabel,
  cancelLabel = 'Annuler',
  tone = 'primary',
  pending = false,
  disabled = false,
  error = null,
  children,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  /** Ce que le geste fait, en une phrase. */
  lead?: ReactNode
  /** Les conséquences en puces, à la place de `lead`. */
  points?: string[]
  /** Un geste moins définitif, proposé avant la confirmation. */
  alternative?: { label: string; onClick: () => void }
  /** Ce qu'il entraîne ailleurs, s'il y a lieu. */
  detail?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  pending?: boolean
  /** La confirmation attend encore une information. */
  disabled?: boolean
  error?: string | null
  children?: ReactNode
}) {
  const action = useRef<HTMLButtonElement>(null)
  const annuler = useRef<HTMLButtonElement>(null)
  const empile = !lead

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-navy/50" />
        <Dialog.Content
          // Radix réclame une description : sans phrase ni puces, le contenu en tient lieu.
          {...(!lead && !points && { 'aria-describedby': undefined })}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(points ? annuler : action).current?.focus()
          }}
          className="fixed left-1/2 top-1/2 z-[80] max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-paper p-6 shadow-[0_24px_60px_-20px_rgba(31,42,55,0.3)] focus:outline-none"
        >
          {points && (
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" aria-hidden />
            </span>
          )}
          <Dialog.Title className="font-display text-lg font-bold leading-snug text-navy">
            {title}
          </Dialog.Title>
          {lead && (
            <Dialog.Description asChild>
              <p className="mt-2 text-sm leading-relaxed text-ink-mid">{lead}</p>
            </Dialog.Description>
          )}
          {points && (
            <Dialog.Description asChild>
              <ul className="mt-3 space-y-2">
                {points.map((p) => (
                  <li key={p} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-mid">
                    <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                    {p}
                  </li>
                ))}
              </ul>
            </Dialog.Description>
          )}
          {detail && (
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{detail}</p>
          )}
          {children}

          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl bg-red-50 p-3 text-[13px] leading-relaxed text-red-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          <div className={empile ? 'mt-5 space-y-2' : 'mt-5 flex flex-wrap gap-2'}>
            {alternative && (
              <button
                type="button"
                onClick={alternative.onClick}
                disabled={pending}
                className={`btn btn-primary text-xs ${empile ? 'w-full justify-center' : ''}`}
              >
                {alternative.label}
              </button>
            )}
            <button
              ref={action}
              type="button"
              onClick={onConfirm}
              disabled={pending || disabled}
              className={`btn text-xs disabled:opacity-55 ${empile ? 'w-full justify-center' : ''} ${
                tone === 'danger' ? 'bg-red-600 text-white hover:bg-red-700' : 'btn-primary'
              }`}
            >
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              {confirmLabel}
            </button>
            <button
              ref={annuler}
              type="button"
              onClick={onClose}
              disabled={pending}
              className={`btn btn-outline text-xs ${empile ? 'w-full justify-center' : ''}`}
            >
              {cancelLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
