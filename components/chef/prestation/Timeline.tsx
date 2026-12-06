import { Check } from 'lucide-react'
import type { Etape, EtatEtape } from './deroule'

/**
 * Les cinq étapes de la prestation (06/12, N° 2b) : à l’horizontale dès la
 * tablette, à la verticale sur téléphone, une étape par ligne.
 */
export function Timeline({ etapes }: { etapes: Etape[] }) {
  return (
    <ol aria-label="Étapes de la prestation" className="flex flex-col gap-0 sm:flex-row sm:gap-1">
      {etapes.map((etape, i) => {
        const derniere = i === etapes.length - 1
        return (
          <li
            key={etape.statut}
            aria-current={etape.etat === 'en-cours' ? 'step' : undefined}
            className="flex min-w-0 flex-1 gap-3 sm:flex-col sm:gap-2.5"
          >
            <div className="flex flex-col items-center sm:w-full sm:flex-row">
              <Rond etat={etape.etat} />
              {!derniere && (
                <span
                  aria-hidden
                  className={`min-h-5 w-0.5 flex-1 sm:mx-2 sm:h-0.5 sm:min-h-0 sm:w-auto ${
                    etape.etat === 'fait' ? 'bg-navy' : 'bg-[#D5DDE4]'
                  }`}
                />
              )}
            </div>
            <div className={`min-w-0 ${derniere ? '' : 'pb-4 sm:pb-0'}`}>
              <p className={`text-sm font-semibold leading-tight ${TEXTE[etape.etat]}`}>
                {etape.label}
                <span className="sr-only"> : {LECTEUR[etape.etat]}</span>
              </p>
              {etape.detail && (
                <p className={`mt-0.5 text-xs leading-snug ${DETAIL[etape.etat]}`}>
                  {etape.detail}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const TEXTE: Record<EtatEtape, string> = {
  fait: 'text-navy',
  'en-cours': 'text-navy',
  'a-venir': 'text-ink-soft',
  client: 'text-ink-soft',
  manque: 'text-red-700',
}

const DETAIL: Record<EtatEtape, string> = {
  fait: 'text-ink-soft',
  'en-cours': 'font-medium text-amber-ink',
  'a-venir': 'text-ink-soft',
  client: 'text-ink-soft',
  manque: 'text-red-700',
}

const LECTEUR: Record<EtatEtape, string> = {
  fait: 'faite',
  'en-cours': 'en cours',
  'a-venir': 'à venir',
  client: 'faite par le client',
  manque: 'non pointée',
}

function Rond({ etat }: { etat: EtatEtape }) {
  const base = 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full'
  switch (etat) {
    case 'fait':
      return (
        <span aria-hidden className={`${base} bg-navy text-white`}>
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      )
    case 'en-cours':
      return (
        <span aria-hidden className={`${base} bg-amber ring-[5px] ring-amber/25`}>
          <span className="h-2.5 w-2.5 rounded-full bg-white" />
        </span>
      )
    case 'manque':
      return (
        <span
          aria-hidden
          className={`${base} border-2 border-red-600 bg-red-50 text-sm font-bold text-red-700`}
        >
          !
        </span>
      )
    case 'client':
      return <span aria-hidden className={`${base} border-2 border-dashed border-[#9AA8B5]`} />
    default:
      return <span aria-hidden className={`${base} border-2 border-[#C9D3DC] bg-white`} />
  }
}
