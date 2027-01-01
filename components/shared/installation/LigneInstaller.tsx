'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { installerSurAndroid, useInstallation } from '@/lib/installation/installation'
import GestesIphone from './GestesIphone'

/** La ligne « Installer sur ce téléphone » des paramètres. À ne monter que si `useInstallation()` répond. */
export default function LigneInstaller() {
  const etat = useInstallation()
  const [gestes, setGestes] = useState(false)

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-navy">Installer sur ce téléphone</p>
        <p className="mt-0.5 text-xs text-ink-soft">Un accès direct à votre espace.</p>
      </div>
      {etat === 'installee' ? (
        <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-mint-ink">
          Installée
        </span>
      ) : (
        <button
          type="button"
          onClick={() => (etat === 'iphone' ? setGestes(true) : installerSurAndroid())}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[rgba(31,42,55,0.16)] px-3 text-xs font-semibold text-navy transition-colors hover:border-navy"
        >
          <Download className="h-4 w-4" aria-hidden />
          Installer
        </button>
      )}
      <GestesIphone open={gestes} onOpenChange={setGestes} />
    </div>
  )
}
