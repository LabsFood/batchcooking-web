'use client'

import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'

const PromoBlackFriday = dynamic(() => import('./PromoBlackFriday'), { ssr: false })

/** Le 1er décembre à minuit, heure de Paris : après le Cyber Monday. */
const FIN = Date.parse('2026-12-01T00:00:00+01:00')

/** La campagne finie, sa fenêtre n'est plus téléchargée, sauf demandée par `?promo=1`. */
export default function PromoSiBesoin() {
  const force = useSearchParams().get('promo') === '1'
  // eslint-disable-next-line react-hooks/purity -- la date ne change pas d'un rendu à l'autre
  return force || Date.now() < FIN ? <PromoBlackFriday /> : null
}
