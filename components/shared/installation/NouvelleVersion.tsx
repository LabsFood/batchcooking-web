'use client'

import { useEffect, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'

const ICI = process.env.NEXT_PUBLIC_VERSION_SITE
/** Pas plus d'une question toutes les cinq minutes. */
const PAUSE_MS = 5 * 60_000

/**
 * « Nouvelle version disponible » : une application installée reste ouverte des jours en
 * arrière-plan et garde l'ancien code. On compare au retour sur l'écran, jamais pendant l'usage,
 * et on ne recharge que si la personne le demande : elle peut être au milieu d'un formulaire.
 */
export default function NouvelleVersion() {
  const [enLigne, setEnLigne] = useState<string | null>(null)
  const [ecartee, setEcartee] = useState<string | null>(null)
  const derniere = useRef(0)

  useEffect(() => {
    async function comparer() {
      if (document.visibilityState !== 'visible' || Date.now() - derniere.current < PAUSE_MS) return
      derniere.current = Date.now()
      try {
        const reponse = await fetch('/version', { cache: 'no-store' })
        if (!reponse.ok) return
        const { version } = (await reponse.json()) as { version?: string }
        setEnLigne(version ?? null)
      } catch {
        // Hors connexion : on redemandera au prochain retour.
        derniere.current = 0
      }
    }
    document.addEventListener('visibilitychange', comparer)
    return () => document.removeEventListener('visibilitychange', comparer)
  }, [])

  if (!enLigne || enLigne === ICI || enLigne === ecartee) return null

  return (
    <div
      role="status"
      // slow-out : le bandeau se pose en 200 ms, au-dessus de la barre basse
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 rounded-2xl bg-paper py-3 pl-4 pr-1.5 shadow-[0_18px_50px_-18px_rgba(31,42,55,0.4)] duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none sm:left-auto sm:right-4 sm:w-96 lg:bottom-4"
    >
      <RefreshCw className="h-4 w-4 shrink-0 text-navy" aria-hidden />
      <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-navy">Nouvelle version disponible</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-10 shrink-0 rounded-full border-[1.5px] border-[rgba(31,42,55,0.16)] px-3 text-xs font-semibold text-navy transition-colors hover:border-navy"
      >
        Mettre à jour
      </button>
      <button
        type="button"
        aria-label="Fermer"
        onClick={() => setEcartee(enLigne)}
        className="flex h-10 w-10 shrink-0 items-center justify-center text-ink-soft transition-colors hover:text-navy"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}
