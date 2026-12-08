'use client'

import { ExternalLink } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'

/**
 * Sous l'aperçu client de « Ma vitrine » : ouvre la vraie vitrine publique, par
 * son lien (MajorD, 08/12). Grisé tant qu'elle n'est pas en ligne, avec la raison.
 */
export default function VoirEnLigne({
  path,
  enLigne,
  approuve,
}: {
  path: string | null
  enLigne: boolean
  approuve: boolean
}) {
  if (!path || !enLigne) {
    return (
      <>
        <span
          aria-disabled
          className="btn btn-outline mt-5 w-full cursor-not-allowed justify-center text-sm opacity-50"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Voir ma vitrine en ligne
        </span>
        <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-ink-soft">
          Votre vitrine n’est pas encore en ligne
          <InfoPopover label="Pourquoi ma vitrine n’est pas en ligne ?">
            {approuve
              ? 'Votre vitrine est hors ligne : remettez-la en ligne pour que vos clients la voient. Le bouton s’activera aussitôt.'
              : 'Votre vitrine s’ouvre quand votre candidature est approuvée. Vous pouvez la préparer dès maintenant.'}
          </InfoPopover>
        </p>
      </>
    )
  }
  const url = `labsfood.fr${path}`
  return (
    <>
      <a
        href={path}
        target="_blank"
        rel="noreferrer"
        className="btn btn-outline mt-5 w-full justify-center text-sm"
      >
        <ExternalLink className="h-4 w-4" aria-hidden />
        Voir ma vitrine en ligne
      </a>
      <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-ink-soft">
        <span className="min-w-0 truncate">{url}</span>
        <InfoPopover label="Que montre ce lien ?">
          Ouvre votre vitrine publique dans un nouvel onglet, telle que vos clients la voient.
          Elle montre ce qui est enregistré : enregistrez d’abord pour y voir vos dernières
          modifications.
        </InfoPopover>
      </p>
    </>
  )
}
