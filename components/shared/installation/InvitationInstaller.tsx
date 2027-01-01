'use client'

import { useState } from 'react'
import Image from 'next/image'
import {
  installerSurAndroid,
  reporterInvitation,
  useInstallation,
  useInvitationReportee,
} from '@/lib/installation/installation'
import GestesIphone from './GestesIphone'

/**
 * L'invitation à mettre le site sur l'écran d'accueil, dans l'espace connecté et sur
 * téléphone seulement. « Plus tard » la retire 30 jours ; elle reste dans les paramètres.
 */
export default function InvitationInstaller() {
  const etat = useInstallation()
  const reportee = useInvitationReportee()
  const [gestes, setGestes] = useState(false)

  if ((etat !== 'android' && etat !== 'iphone') || reportee) return null

  return (
    <section className="panel p-5">
      <div className="flex gap-3.5">
        <Image src="/icone-app-192.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl" />
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold leading-tight text-navy">
            Lab’s Food sur votre écran d’accueil
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-mid">
            Vos sessions et vos messages s’ouvrent d’un toucher.
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          className="btn btn-amber"
          onClick={() => (etat === 'iphone' ? setGestes(true) : installerSurAndroid())}
        >
          Installer
        </button>
        <button
          type="button"
          className="min-h-11 px-4 text-sm font-semibold text-ink-mid hover:text-navy"
          onClick={() => reporterInvitation(30)}
        >
          Plus tard
        </button>
      </div>
      {/* Un iPhone ne dit pas si l'installation a eu lieu : on ne redemande pas avant un an. */}
      <GestesIphone open={gestes} onOpenChange={setGestes} onCompris={() => reporterInvitation(365)} />
    </section>
  )
}
