'use client'

import { useState } from 'react'
import { Copy, Share2 } from 'lucide-react'

/** Un code de parrainage, à copier ou à envoyer avec le menu de partage du téléphone. */
export function CodeAPartager({ code, texte }: { code: string; texte: string }) {
  const [copie, setCopie] = useState<'code' | 'message' | null>(null)

  const copier = (quoi: 'code' | 'message') => {
    navigator.clipboard?.writeText(quoi === 'code' ? code : texte).catch(() => {})
    setCopie(quoi)
    setTimeout(() => setCopie(null), 2000)
  }
  const partager = () => {
    // Sans menu de partage (la plupart des ordinateurs), le message est copié.
    if (navigator.share) navigator.share({ text: texte }).catch(() => {})
    else copier('message')
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="min-w-0 flex-1 basis-40 rounded-xl border-[1.5px] border-dashed border-[rgba(31,42,55,0.28)] bg-cream-soft px-4 py-3 font-mono text-lg tracking-wide text-navy">
        {code}
      </span>
      <button type="button" onClick={() => copier('code')} className="btn btn-outline">
        <Copy className="h-4 w-4" aria-hidden />
        {copie === 'code' ? 'Copié' : 'Copier'}
      </button>
      <button type="button" onClick={partager} className="btn btn-navy">
        <Share2 className="h-4 w-4" aria-hidden />
        {copie === 'message' ? 'Message copié' : 'Partager'}
      </button>
    </div>
  )
}
