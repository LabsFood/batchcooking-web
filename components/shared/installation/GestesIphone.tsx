'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Share, SquarePlus, X } from 'lucide-react'

/** Les deux gestes d'installation sur iPhone : Apple n'autorise pas de bouton. */
export default function GestesIphone({
  open,
  onOpenChange,
  onCompris,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompris?: () => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* mise en scène : le fond s'assombrit, la feuille monte, sortie en 120 ms */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-navy-deep/60 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:[animation-duration:120ms] motion-reduce:animate-none" />
        <Dialog.Content
          aria-describedby={undefined}
          className="app-shell fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg rounded-t-3xl bg-paper px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-6 focus:outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=closed]:[animation-duration:120ms] motion-reduce:animate-none"
        >
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-balance font-display text-xl font-bold leading-tight text-navy">
              Ajouter Lab’s Food à l’écran d’accueil
            </Dialog.Title>
            <Dialog.Close
              aria-label="Fermer"
              className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft hover:text-navy"
            >
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
          </div>
          <ol className="mt-5 space-y-4 text-sm leading-relaxed text-ink">
            <Geste Icon={Share}>
              1. Dans Safari, touchez <b>Partager</b>. S’il n’est pas visible, il est derrière le
              bouton « … ».
            </Geste>
            <Geste Icon={SquarePlus}>
              2. Choisissez <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.
            </Geste>
          </ol>
          <button
            type="button"
            className="btn btn-amber mt-6 w-full"
            onClick={() => {
              onCompris?.()
              onOpenChange(false)
            }}
          >
            J’ai compris
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Geste({ Icon, children }: { Icon: typeof Share; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream-soft text-navy">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span>{children}</span>
    </li>
  )
}
