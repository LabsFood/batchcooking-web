'use client'

import { useRef, type ReactNode } from 'react'
import { Camera, Send } from 'lucide-react'
import { MAX_MESSAGE } from '@/lib/api/menu-assistant'

/** Au doigt, Entrée va à la ligne : une liste d'envies ou un frigo s'écrit sur plusieurs. */
const auDoigt = () => window.matchMedia('(pointer: coarse)').matches

export function Saisie({
  valeur,
  onChange,
  onEnvoyer,
  onPhoto,
  occupe,
  placeholder,
  puces,
}: {
  valeur: string
  onChange: (texte: string) => void
  onEnvoyer: () => void
  onPhoto: (fichier: File) => void
  occupe: boolean
  placeholder: string
  puces: ReactNode
}) {
  const fichier = useRef<HTMLInputElement>(null)
  const lignes = Math.min(6, Math.max(1, valeur.split('\n').length))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onEnvoyer()
      }}
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 -mb-14 border-t border-[var(--line)] bg-paper px-4 pb-4 pt-3 sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:mb-0 lg:rounded-t-2xl lg:border-x"
    >
      <div className="mb-3 flex flex-wrap gap-2">{puces}</div>
      <div className="flex items-end gap-2">
        <input
          ref={fichier}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const photo = e.target.files?.[0]
            // Pour pouvoir reprendre la même photo après une lecture ratée.
            e.target.value = ''
            if (photo) onPhoto(photo)
          }}
        />
        <button
          type="button"
          aria-label="Photographier mon frigo"
          disabled={occupe}
          onClick={() => fichier.current?.click()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line-strong)] text-navy transition-colors hover:bg-cream-soft disabled:opacity-50"
        >
          <Camera className="h-5 w-5" aria-hidden />
        </button>
        <textarea
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !auDoigt()) {
              e.preventDefault()
              onEnvoyer()
            }
          }}
          rows={lignes}
          maxLength={MAX_MESSAGE}
          placeholder={placeholder}
          aria-label="Votre message à l’assistant"
          className="min-h-11 flex-1 resize-none rounded-3xl border border-[var(--line-strong)] bg-paper px-4 py-2.5 text-base leading-snug text-navy outline-none transition-colors placeholder:text-ink-soft focus:border-amber-deep sm:text-[15px]"
        />
        <button
          type="submit"
          aria-label="Envoyer"
          disabled={occupe || !valeur.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber text-navy transition-colors hover:bg-[#F7AC2B] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </form>
  )
}
